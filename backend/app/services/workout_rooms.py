from datetime import UTC, datetime, timedelta
from math import floor, isfinite

from sqlalchemy import and_, func, insert, literal, or_, select

from app import db
from app.models import Alert, Room, RoomChallenge, RoomParticipant, User
from app.services.calorie_validation_service import (
    ABSOLUTE_MAX_WEIGHT_KG,
    ABSOLUTE_MIN_WEIGHT_KG,
    CalorieValidationService,
    MAX_REPS_PER_MINUTE,
)
from app.services.workout_energy import TRACKING_VERSION, estimate_active_kcal

ROOM_EXERCISES = {
    'squat': 'Squats', 'pushup': 'Pushups', 'lunge': 'Lunges', 'jumping_jack': 'Jumping Jacks',
    'high_knee': 'High Knees', 'burpee': 'Burpees', 'plank': 'Plank', 'situp': 'Sit-Ups',
    'leg_raise': 'Leg Raises', 'bicycle_crunch': 'Bicycle Crunches',
}
MAX_ROOM_PARTICIPANTS = 6
MAX_ROOM_MINUTES = 60
MAX_ROOM_REPS = int(max(MAX_REPS_PER_MINUTE.values()) * MAX_ROOM_MINUTES) + 1
COUNTDOWN_SECONDS = 3
LOBBY_MINUTES = 30


class WorkoutRoomError(Exception):
    def __init__(self, message, status=409):
        super().__init__(message)
        self.status = status


def utc_now():
    return datetime.now(UTC).replace(tzinfo=None)


def _timestamp(value):
    return value.replace(tzinfo=UTC).isoformat() if value else None


def get_challenge(room_id, *, lock=False):
    query = select(RoomChallenge).where(RoomChallenge.room_id == room_id)
    if lock:
        query = query.with_for_update().execution_options(populate_existing=True)
    challenge = db.session.execute(query).scalar_one_or_none()
    if challenge is None:
        raise WorkoutRoomError('Workout room not found.', 404)
    return challenge


def _participants(room_id, *, lock=False):
    query = select(RoomParticipant).where(RoomParticipant.room_id == room_id)
    if lock:
        query = query.with_for_update().execution_options(populate_existing=True)
    return db.session.scalars(query).all()


def _profile_weight(user):
    weight = user.weight
    if weight is None or not isfinite(weight) or not ABSOLUTE_MIN_WEIGHT_KG <= weight <= ABSOLUTE_MAX_WEIGHT_KG:
        raise WorkoutRoomError('Add a valid body weight to your profile to join a workout room.', 422)
    return weight


def snapshot(challenge, participants=None):
    room = challenge.room
    if participants is None:
        participants = _participants(room.id)
    standings = sorted(participants, key=lambda p: (-_goal_progress(challenge, p), p.joined_at, p.user_id))
    return {
        'id': room.id,
        'name': room.name,
        'host_id': room.created_by,
        'exercise': challenge.exercise,
        'max_participants': room.max_participants,
        'duration_minutes': room.duration_limit,
        'target_calories': room.max_calorie_goal,
        'tracking_version': challenge.tracking_version,
        'goal_type': challenge.goal_type,
        'goal_target': challenge.goal_target or room.max_calorie_goal,
        'status': challenge.status,
        'starts_at': _timestamp(challenge.starts_at),
        'ends_at': _timestamp(challenge.ends_at),
        'finished_at': _timestamp(challenge.finished_at),
        'lobby_expires_at': _timestamp(challenge.lobby_expires_at),
        'winner_id': challenge.winner_id,
        'revision': challenge.revision,
        'server_time': _timestamp(utc_now()),
        'participants': [
            {
                'user_id': p.user_id, 'video_identity': p.video_identity, 'name': p.user.name,
                'joined_at': _timestamp(p.joined_at), 'reps': p.reps, 'active_ms': p.active_ms,
                'calories': p.score_milli_kcal / 1000,
            }
            for p in standings
        ],
    }


def list_challenges(user_id):
    membership = select(RoomParticipant.room_id).where(
        RoomParticipant.room_id == RoomChallenge.room_id, RoomParticipant.user_id == user_id
    ).exists()
    challenges = db.session.scalars(
        select(RoomChallenge)
        .where(or_(
            and_(RoomChallenge.status == 'lobby', RoomChallenge.lobby_expires_at > utc_now()),
            and_(membership, RoomChallenge.status.in_(('active', 'finished'))),
        ))
        .order_by(RoomChallenge.room_id.desc())
        .limit(50)
    ).all()
    return [snapshot(challenge) for challenge in challenges]


def calorie_leaderboard(user_id):
    totals = (
        select(RoomParticipant.user_id, func.sum(RoomParticipant.score_milli_kcal).label('total'))
        .join(RoomChallenge, RoomChallenge.room_id == RoomParticipant.room_id)
        .where(RoomChallenge.status.in_(('active', 'finished')))
        .group_by(RoomParticipant.user_id)
        .having(func.sum(RoomParticipant.score_milli_kcal) > 0)
        .subquery()
    )
    ranked = select(
        totals.c.user_id, totals.c.total,
        func.rank().over(order_by=totals.c.total.desc()).label('rank'),
    ).subquery()
    query = select(User.id, User.name, ranked.c.total, ranked.c.rank).join(ranked, ranked.c.user_id == User.id)

    def entry(row):
        return {'user_id': row.id, 'name': row.name, 'calories': row.total / 1000, 'rank': row.rank}

    leaders = db.session.execute(query.order_by(ranked.c.total.desc(), User.id).limit(10)).all()
    own = db.session.execute(query.where(User.id == user_id)).first()
    return {'leaders': [entry(row) for row in leaders], 'you': entry(own) if own else None}


def create_challenge(
    user, *, name, exercise, max_participants, duration_minutes, target_calories,
    tracking_version=1, goal_type='calories', goal_target=None,
):
    target = goal_target if goal_target is not None else target_calories
    if tracking_version == 1 and (exercise not in ('squat', 'jumping_jack') or goal_type != 'calories' or goal_target is not None):
        raise WorkoutRoomError('This goal requires the current workout tracker.', 422)
    if goal_type == 'calories' and target > 500:
        raise WorkoutRoomError('The calorie target must be at most 500 kcal.', 422)
    if goal_type == 'reps' and (exercise == 'plank' or target > 500):
        raise WorkoutRoomError('Choose a repetition-based exercise and a target up to 500 reps.', 422)
    if goal_type == 'hold_seconds' and (exercise != 'plank' or target > duration_minutes * 60):
        raise WorkoutRoomError('The plank hold target must fit within the room duration.', 422)
    weight = _profile_weight(user)
    room = Room(
        name=name, max_participants=max_participants, duration_limit=duration_minutes,
        min_calorie_goal=1, max_calorie_goal=target if goal_type == 'calories' else target_calories,
        created_by=user.id,
    )
    challenge = RoomChallenge(
        room=room, exercise=exercise, lobby_expires_at=utc_now() + timedelta(minutes=LOBBY_MINUTES),
        tracking_version=tracking_version, goal_type=goal_type, goal_target=target,
    )
    db.session.add(challenge)
    db.session.flush()
    db.session.add(RoomParticipant(room_id=room.id, user_id=user.id, weight_kg=weight))
    message = f'{user.name} opened {name} for {ROOM_EXERCISES[exercise]}.'
    db.session.execute(
        insert(Alert.__table__).from_select(
            ['user_id', 'room_id', 'alert_type', 'severity', 'message', 'is_read', 'created_at'],
            select(User.id, literal(room.id), literal('workout_room'), literal('info'),
                   literal(message), literal(False), literal(utc_now())).where(User.id != user.id),
        )
    )
    db.session.commit()
    return challenge, message


def _require_lobby(challenge):
    if challenge.status != 'lobby' or challenge.lobby_expires_at <= utc_now():
        raise WorkoutRoomError('This lobby is closed.')


def join_challenge(room_id, user):
    challenge = get_challenge(room_id, lock=True)
    participants = _participants(room_id, lock=True)
    if any(member.user_id == user.id for member in participants) and challenge.status in ('lobby', 'active'):
        return challenge, False
    _require_lobby(challenge)
    if len(participants) >= challenge.room.max_participants:
        raise WorkoutRoomError('This workout room is full.')
    db.session.add(RoomParticipant(room_id=room_id, user_id=user.id, weight_kg=_profile_weight(user)))
    challenge.revision += 1
    db.session.commit()
    return challenge, True


def _finish(challenge, status, at, winner_id=None):
    challenge.status = status
    challenge.finished_at = at
    challenge.winner_id = winner_id
    challenge.room.is_active = False


def leave_challenge(room_id, user_id):
    challenge = get_challenge(room_id, lock=True)
    _require_lobby(challenge)
    member = db.session.get(RoomParticipant, (room_id, user_id), with_for_update=True)
    if member is None:
        return challenge, False, None
    departed_identity = member.video_identity
    if challenge.room.created_by == user_id:
        _finish(challenge, 'cancelled', utc_now())
    else:
        db.session.delete(member)
    challenge.revision += 1
    db.session.commit()
    return challenge, True, departed_identity


def start_challenge(room_id, user_id):
    challenge = get_challenge(room_id, lock=True)
    if challenge.room.created_by != user_id:
        raise WorkoutRoomError('Only the host can start this challenge.', 403)
    if challenge.status == 'active':
        return challenge, False
    _require_lobby(challenge)
    if len(_participants(room_id, lock=True)) < 2:
        raise WorkoutRoomError('At least two participants are needed to start.')
    challenge.status = 'active'
    challenge.starts_at = utc_now() + timedelta(seconds=COUNTDOWN_SECONDS)
    challenge.ends_at = challenge.starts_at + timedelta(minutes=challenge.room.duration_limit)
    challenge.revision += 1
    db.session.commit()
    return challenge, True


def _goal_progress(challenge, member):
    if challenge.goal_type == 'reps':
        return member.reps
    if challenge.goal_type == 'hold_seconds':
        return member.active_ms / 1000
    return member.score_milli_kcal / 1000


def score_challenge(room_id, user_id, reps, active_ms=None):
    challenge = get_challenge(room_id, lock=True)
    member = db.session.get(RoomParticipant, (room_id, user_id), with_for_update=True)
    if member is None:
        raise WorkoutRoomError('Join the workout room before submitting reps.', 403)

    now = utc_now()
    if challenge.status == 'active' and now >= challenge.ends_at:
        _finish(challenge, 'finished', challenge.ends_at)
        challenge.revision += 1
        db.session.commit()
        return challenge, True, True
    if challenge.status != 'active' or now < challenge.starts_at:
        return challenge, False, False

    tracked = challenge.tracking_version == TRACKING_VERSION
    if tracked and active_ms is None:
        raise WorkoutRoomError('The score update must include tracked activity time.', 422)
    if tracked and challenge.exercise == 'plank' and reps:
        raise WorkoutRoomError('A plank is scored by hold time.', 422)
    if reps < member.reps or (tracked and active_ms < member.active_ms):
        return challenge, False, False
    if reps == member.reps and (not tracked or active_ms == member.active_ms):
        return challenge, False, False

    elapsed = (now - challenge.starts_at).total_seconds()
    since_update = (now - (member.last_scored_at or challenge.starts_at)).total_seconds()
    max_reps_per_second = MAX_REPS_PER_MINUTE.get(challenge.exercise, 0) / 60
    if reps > member.reps and (reps > floor(elapsed * max_reps_per_second) + 1
                              or reps - member.reps > floor(since_update * max_reps_per_second) + 2):
        raise WorkoutRoomError('Rep count is ahead of the workout clock.', 422)

    if tracked:
        if active_ms > floor(elapsed * 1000) + 300 or active_ms - member.active_ms > floor(since_update * 1000) + 300:
            raise WorkoutRoomError('Tracked activity time is ahead of the workout clock.', 422)
        member.active_ms = active_ms
        estimate = estimate_active_kcal(challenge.exercise, member.weight_kg, active_ms)
    else:
        estimate = CalorieValidationService().estimate_exercise_calories(
            challenge.exercise, member.weight_kg, reps, max_duration_minutes=elapsed / 60
        )
    member.score_milli_kcal = round(estimate * 1000)
    member.reps = reps
    member.last_scored_at = now
    won = _goal_progress(challenge, member) >= (challenge.goal_target or challenge.room.max_calorie_goal)
    if won:
        _finish(challenge, 'finished', now, user_id)
    challenge.revision += 1
    db.session.commit()
    return challenge, True, won


def expire_challenge(room_id):
    challenge = get_challenge(room_id, lock=True)
    now = utc_now()
    if challenge.status == 'lobby' and challenge.lobby_expires_at <= now:
        _finish(challenge, 'cancelled', challenge.lobby_expires_at)
    elif challenge.status == 'active' and challenge.ends_at <= now:
        _finish(challenge, 'finished', challenge.ends_at)
    else:
        return challenge, False
    challenge.revision += 1
    db.session.commit()
    return challenge, True


def due_challenge_ids():
    now = utc_now()
    return db.session.scalars(
        select(RoomChallenge.room_id).where(or_(
            and_(RoomChallenge.status == 'lobby', RoomChallenge.lobby_expires_at <= now),
            and_(RoomChallenge.status == 'active', RoomChallenge.ends_at <= now),
        )).limit(100)
    ).all()
