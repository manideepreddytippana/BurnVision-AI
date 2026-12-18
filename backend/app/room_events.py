from threading import Lock
from time import time

from flask import current_app, session
from flask_jwt_extended import decode_token
from flask_jwt_extended.exceptions import JWTExtendedException
from flask_socketio import SocketIO, disconnect, join_room, leave_room
from jwt import PyJWTError

from app import db
from app.models import TokenBlocklist, User
from app.services.room_video import disconnect_media, video_settings
from app.services.workout_rooms import due_challenge_ids, expire_challenge, snapshot

socketio = SocketIO(async_mode='threading')


@socketio.on('connect')
def connect_rooms(auth):
    if not isinstance(auth, dict) or not isinstance(auth.get('token'), str):
        return False
    try:
        claims = decode_token(auth['token'])
        user_id = int(claims['sub'])
    except (PyJWTError, JWTExtendedException, ValueError, KeyError, TypeError):
        return False
    if claims['type'] != 'access' or db.session.get(User, user_id) is None:
        return False
    if TokenBlocklist.query.filter_by(jti=claims['jti']).first() is not None:
        return False
    session['room_socket_exp'] = claims['exp']
    join_room('workout-users')
    ensure_room_maintenance()


@socketio.on('rooms:watch')
def watch_room(room_id):
    if session.get('room_socket_exp', 0) <= time():
        disconnect()
        return
    previous = session.pop('watched_workout_room', None)
    if previous is not None:
        leave_room(f'workout-room:{previous}')
    if type(room_id) is int and 0 < room_id < 2**31:
        join_room(f'workout-room:{room_id}')
        session['watched_workout_room'] = room_id


def publish_challenge(challenge, *, directory=False, data=None):
    room = data if data is not None else snapshot(challenge)
    socketio.emit('rooms:state', room, to=f"workout-room:{room['id']}")
    if directory:
        socketio.emit('rooms:changed', {'id': room['id']}, to='workout-users')
    if room['status'] in ('finished', 'cancelled'):
        schedule_media_disconnect(room['id'])


def schedule_media_disconnect(room_id, identity=None):
    app = current_app._get_current_object()
    if not app.testing and all(video_settings(app.config)):
        socketio.start_background_task(disconnect_media, app, room_id, identity)


def ensure_room_maintenance():
    app = current_app._get_current_object()
    if app.testing:
        return
    maintenance = app.extensions['workout_room_maintenance']
    with maintenance['lock']:
        if maintenance['task'] is None:
            maintenance['task'] = socketio.start_background_task(_maintain_rooms, app)


def _maintain_rooms(app):
    while True:
        try:
            with app.app_context():
                due = due_challenge_ids()
                db.session.rollback()
                for room_id in due:
                    challenge, changed = expire_challenge(room_id)
                    if changed:
                        publish_challenge(challenge, directory=True)
                    db.session.remove()
        except Exception:
            app.logger.exception('Unable to finalize expired workout rooms')
        socketio.sleep(2)


def init_room_events(app, allowed_origins):
    app.extensions['workout_room_maintenance'] = {'lock': Lock(), 'task': None}
    socketio.init_app(app, cors_allowed_origins=allowed_origins, max_http_buffer_size=16_384)
