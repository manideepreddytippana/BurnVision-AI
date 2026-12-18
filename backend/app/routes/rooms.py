from flask import Blueprint, current_app
from flask_jwt_extended import get_jwt_identity, jwt_required
from marshmallow import Schema, fields, validate

from app import db
from app.models import RoomParticipant, User
from app.rate_limiter import RATE_LIMIT_READ, RATE_LIMIT_WRITE, limiter
from app.room_events import ensure_room_maintenance, publish_challenge, schedule_media_disconnect, socketio
from app.schemas import validate_with
from app.services.room_push import notify_subscribers, push_configured, remove_subscription, save_subscription
from app.services.room_video import participant_token, video_settings
from app.services.workout_rooms import (
    MAX_ROOM_MINUTES,
    MAX_ROOM_PARTICIPANTS,
    MAX_ROOM_REPS,
    ROOM_EXERCISES,
    WorkoutRoomError,
    create_challenge,
    calorie_leaderboard,
    expire_challenge,
    get_challenge,
    join_challenge,
    leave_challenge,
    list_challenges,
    score_challenge,
    snapshot,
    start_challenge,
    utc_now,
)

rooms_bp = Blueprint('rooms', __name__)


class CreateWorkoutRoomSchema(Schema):
    name = fields.String(required=True, validate=validate.Length(min=1, max=80))
    exercise = fields.String(required=True, validate=validate.OneOf(ROOM_EXERCISES))
    max_participants = fields.Integer(required=True, strict=True, validate=validate.Range(min=2, max=MAX_ROOM_PARTICIPANTS))
    duration_minutes = fields.Integer(required=True, strict=True, validate=validate.Range(min=1, max=MAX_ROOM_MINUTES))
    target_calories = fields.Integer(load_default=15, strict=True, validate=validate.Range(min=1, max=500))
    tracking_version = fields.Integer(load_default=1, strict=True, validate=validate.OneOf((1, 2)))
    goal_type = fields.String(load_default='calories', validate=validate.OneOf(('calories', 'reps', 'hold_seconds')))
    goal_target = fields.Integer(strict=True, validate=validate.Range(min=1, max=3600))


class ScoreWorkoutRoomSchema(Schema):
    reps = fields.Integer(required=True, strict=True, validate=validate.Range(min=0, max=MAX_ROOM_REPS))
    active_ms = fields.Integer(strict=True, validate=validate.Range(min=0, max=MAX_ROOM_MINUTES * 60_000))


class PushEndpointSchema(Schema):
    endpoint = fields.String(required=True, validate=validate.Length(min=12, max=2048))


class PushKeysSchema(Schema):
    p256dh = fields.String(required=True, validate=validate.Length(min=87, max=88))
    auth = fields.String(required=True, validate=validate.Length(min=22, max=24))


class PushSubscriptionSchema(PushEndpointSchema):
    keys = fields.Nested(PushKeysSchema, required=True)


@rooms_bp.errorhandler(WorkoutRoomError)
def handle_room_error(error):
    db.session.rollback()
    return {'message': str(error)}, error.status


def _current_user():
    user = db.session.get(User, int(get_jwt_identity()))
    if user is None:
        raise WorkoutRoomError('Account not found.', 401)
    return user


def _room_response(challenge, changed, *, directory=False):
    data = snapshot(challenge)
    if changed:
        publish_challenge(challenge, directory=directory, data=data)
    return {'room': data}


@rooms_bp.before_request
def resume_room_maintenance():
    ensure_room_maintenance()


@rooms_bp.get('')
@limiter.limit(RATE_LIMIT_READ)
@jwt_required()
def list_rooms():
    return {'rooms': list_challenges(int(get_jwt_identity()))}


@rooms_bp.post('')
@limiter.limit('5 per hour')
@jwt_required()
@validate_with(CreateWorkoutRoomSchema)
def create_room(validated_data):
    validated_data['name'] = validated_data['name'].strip()
    if not validated_data['name']:
        raise WorkoutRoomError('Enter a room name.', 422)
    user = _current_user()
    challenge, message = create_challenge(user, **validated_data)
    socketio.emit(
        'rooms:opened', {'id': challenge.room_id, 'name': challenge.room.name, 'message': message, 'host_id': user.id},
        to='workout-users',
    )
    if push_configured():
        socketio.start_background_task(
            notify_subscribers, current_app._get_current_object(), challenge.room_id, user.id, message
        )
    return _room_response(challenge, True, directory=True), 201


@rooms_bp.get('/leaderboard')
@limiter.limit(RATE_LIMIT_READ)
@jwt_required()
def leaderboard():
    return calorie_leaderboard(int(get_jwt_identity()))


@rooms_bp.get('/push')
@limiter.limit(RATE_LIMIT_READ)
@jwt_required()
def get_push_key():
    return {'public_key': current_app.config['WEB_PUSH_PUBLIC_KEY'] if push_configured() else None}


@rooms_bp.post('/push')
@limiter.limit(RATE_LIMIT_WRITE)
@jwt_required()
@validate_with(PushSubscriptionSchema)
def register_push(validated_data):
    if not push_configured():
        raise WorkoutRoomError('Browser push notifications are not configured on this server.', 503)
    save_subscription(_current_user().id, **validated_data)
    return '', 204


@rooms_bp.delete('/push')
@limiter.limit(RATE_LIMIT_WRITE)
@jwt_required()
@validate_with(PushEndpointSchema)
def delete_push(validated_data):
    remove_subscription(int(get_jwt_identity()), **validated_data)
    return '', 204


@rooms_bp.get('/<int:room_id>')
@limiter.limit(RATE_LIMIT_READ)
@jwt_required()
def get_room(room_id):
    challenge = get_challenge(room_id)
    now = utc_now()
    needs_expiry = (challenge.status == 'lobby' and challenge.lobby_expires_at <= now) or (
        challenge.status == 'active' and challenge.ends_at <= now
    )
    if needs_expiry:
        challenge, changed = expire_challenge(room_id)
        return _room_response(challenge, changed, directory=True)
    return _room_response(challenge, False)


@rooms_bp.post('/<int:room_id>/join')
@limiter.limit(RATE_LIMIT_WRITE)
@jwt_required()
def join_room(room_id):
    challenge, changed = join_challenge(room_id, _current_user())
    return _room_response(challenge, changed, directory=True)


@rooms_bp.post('/<int:room_id>/leave')
@limiter.limit(RATE_LIMIT_WRITE)
@jwt_required()
def leave_room(room_id):
    user_id = int(get_jwt_identity())
    challenge, changed, departed_identity = leave_challenge(room_id, user_id)
    if departed_identity and challenge.status == 'lobby':
        schedule_media_disconnect(room_id, departed_identity)
    return _room_response(challenge, changed, directory=True)


@rooms_bp.post('/<int:room_id>/start')
@limiter.limit(RATE_LIMIT_WRITE)
@jwt_required()
def start_room(room_id):
    challenge, changed = start_challenge(room_id, int(get_jwt_identity()))
    return _room_response(challenge, changed, directory=True)


@rooms_bp.post('/<int:room_id>/score')
@limiter.limit('150 per minute')
@jwt_required()
@validate_with(ScoreWorkoutRoomSchema)
def score_room(room_id, validated_data):
    challenge, changed, ended = score_challenge(room_id, int(get_jwt_identity()), **validated_data)
    if changed:
        socketio.emit('rooms:leaderboard-changed', {}, to='workout-users')
    return _room_response(challenge, changed, directory=ended)


@rooms_bp.post('/<int:room_id>/video-token')
@limiter.limit(RATE_LIMIT_WRITE)
@jwt_required()
def video_token(room_id):
    challenge = get_challenge(room_id)
    user = _current_user()
    member = db.session.get(RoomParticipant, (room_id, user.id))
    if member is None:
        raise WorkoutRoomError('Join the workout room before connecting your camera.', 403)
    deadline = challenge.ends_at if challenge.status == 'active' else challenge.lobby_expires_at
    remaining = (deadline - utc_now()).total_seconds()
    if challenge.status not in ('lobby', 'active') or remaining <= 0:
        raise WorkoutRoomError('The workout room is closed.')
    url, key, secret = video_settings(current_app.config)
    if not all((url, key, secret)):
        raise WorkoutRoomError('Live video is not configured on this server.', 503)

    token = participant_token(key, secret, room_id, member.video_identity, remaining)
    return {'server_url': url, 'participant_token': token}
