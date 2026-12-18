import base64
import hashlib
import json
from urllib.parse import urlsplit

import requests
from flask import current_app
from pywebpush import WebPushException, webpush
from sqlalchemy.exc import IntegrityError

from app import db
from app.models import RoomChallenge, RoomPushSubscription
from app.services.workout_rooms import WorkoutRoomError, utc_now


def push_configured():
    return all(current_app.config.get(key) for key in (
        'WEB_PUSH_PUBLIC_KEY', 'WEB_PUSH_PRIVATE_KEY', 'WEB_PUSH_CONTACT',
    ))


def _trusted_push_endpoint(endpoint):
    if any(char.isspace() or ord(char) < 32 for char in endpoint):
        return False
    try:
        url = urlsplit(endpoint)
        if url.scheme != 'https' or url.username is not None or url.password is not None or url.port not in (None, 443):
            return False
    except ValueError:
        return False
    host = url.hostname or ''
    return (
        host in {'fcm.googleapis.com', 'updates.push.services.mozilla.com', 'push.services.mozilla.com'}
        or host.endswith(('.push.apple.com', '.notify.windows.com'))
    ) and bool(url.path) and not url.fragment


def _decode_key(key):
    return base64.b64decode(key + '=' * (-len(key) % 4), altchars=b'-_', validate=True)


def save_subscription(user_id, endpoint, keys):
    if not _trusted_push_endpoint(endpoint):
        raise WorkoutRoomError('This browser push endpoint is unsupported.', 422)
    try:
        public_key = _decode_key(keys['p256dh'])
        valid_keys = len(public_key) == 65 and public_key[0] == 4 and len(_decode_key(keys['auth'])) == 16
    except ValueError:
        valid_keys = False
    if not valid_keys:
        raise WorkoutRoomError('The browser returned invalid push subscription keys.', 422)

    key = hashlib.sha256(endpoint.encode()).hexdigest()
    subscription = db.session.get(RoomPushSubscription, key, with_for_update=True)
    if subscription is None:
        subscription = RoomPushSubscription(endpoint_hash=key, endpoint=endpoint)
        db.session.add(subscription)
    subscription.user_id = user_id
    subscription.p256dh = keys['p256dh'].rstrip('=')
    subscription.auth = keys['auth'].rstrip('=')
    try:
        db.session.commit()
    except IntegrityError as error:
        db.session.rollback()
        raise WorkoutRoomError('The subscription changed. Try enabling notifications again.') from error


def remove_subscription(user_id, endpoint):
    key = hashlib.sha256(endpoint.encode()).hexdigest()
    subscription = db.session.get(RoomPushSubscription, key, with_for_update=True)
    if subscription is not None and subscription.user_id == user_id:
        db.session.delete(subscription)
    db.session.commit()


class _PushSession(requests.Session):
    def post(self, url, **kwargs):
        return super().post(url, allow_redirects=False, **kwargs)


def notify_subscribers(app, room_id, host_id, message):
    with app.app_context():
        notification = json.dumps({'title': 'Workout room open', 'body': message, 'room_id': room_id})
        subscriptions = db.session.execute(
            db.select(
                RoomPushSubscription.endpoint_hash, RoomPushSubscription.endpoint,
                RoomPushSubscription.p256dh, RoomPushSubscription.auth,
            ).where(RoomPushSubscription.user_id != host_id)
        ).all()
        db.session.rollback()

        with _PushSession() as session:
            for key, endpoint, p256dh, auth in subscriptions:
                challenge = db.session.get(RoomChallenge, room_id)
                if challenge is None or challenge.status != 'lobby' or challenge.lobby_expires_at <= utc_now():
                    break
                db.session.rollback()
                if not _trusted_push_endpoint(endpoint):
                    continue
                try:
                    webpush(
                        subscription_info={'endpoint': endpoint, 'keys': {'p256dh': p256dh, 'auth': auth}},
                        data=notification,
                        vapid_private_key=app.config['WEB_PUSH_PRIVATE_KEY'],
                        vapid_claims={'sub': app.config['WEB_PUSH_CONTACT']},
                        requests_session=session,
                        timeout=4,
                        ttl=120,
                    )
                except WebPushException as error:
                    if error.response is not None and error.response.status_code in (404, 410):
                        db.session.query(RoomPushSubscription).filter_by(
                            endpoint_hash=key, p256dh=p256dh, auth=auth
                        ).delete()
                        db.session.commit()
                    else:
                        app.logger.warning('Room push delivery failed for room %s', room_id)
                except (requests.RequestException, ValueError):
                    app.logger.warning('Room push delivery failed for room %s', room_id)
