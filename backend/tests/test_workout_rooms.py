from datetime import datetime, timedelta
from uuid import uuid4

import jwt
import pytest
from flask_jwt_extended import create_access_token, create_refresh_token

from app import create_app, db
from app.models import Alert, LiveWorkoutSession, RoomChallenge, RoomPushSubscription, User
from app.room_events import socketio
from app.services import workout_rooms


@pytest.fixture
def setup_rooms(monkeypatch):
    clock = [datetime(2026, 1, 1, 12)]
    monkeypatch.setattr(workout_rooms, 'utc_now', lambda: clock[0])
    monkeypatch.setattr('app.routes.rooms.utc_now', lambda: clock[0])
    app = create_app({
        'TESTING': True,
        'SQLALCHEMY_DATABASE_URI': 'sqlite:///:memory:',
        'SECRET_KEY': 'room-test-session-key-longer-than-thirty-two-characters',
        'JWT_SECRET_KEY': 'room-test-jwt-key-longer-than-thirty-two-characters',
        'RATELIMIT_ENABLED': False,
        'LIVEKIT_URL': 'wss://example.test',
        'LIVEKIT_API_KEY': 'test-livekit-key',
        'LIVEKIT_API_SECRET': 'livekit-test-secret-longer-than-thirty-two-characters',
    })
    with app.app_context():
        db.create_all()
        users = [
            User(email=f'user{index}@example.com', name=name, password_hash='unused', weight=70)
            for index, name in enumerate(('Host', 'Guest', 'Observer'))
        ]
        db.session.add_all(users)
        db.session.commit()
        tokens = [create_access_token(identity=str(user.id)) for user in users]
    yield app, app.test_client(), tokens, clock
    with app.app_context():
        db.drop_all()


def _auth(token):
    return {'Authorization': f'Bearer {token}'}


def _create(client, token):
    response = client.post('/api/rooms', headers=_auth(token), json={
        'name': 'Lunch break',
        'exercise': 'squat',
        'max_participants': 2,
        'duration_minutes': 2,
        'target_calories': 1,
    })
    assert response.status_code == 201, response.json
    return response.json['room']


def test_room_calorie_leaderboard_aggregates_history_and_shares_tie_ranks(setup_rooms):
    app, client, (host, guest, observer), _ = setup_rooms
    from app.models import RoomParticipant

    assert client.get('/api/rooms/leaderboard').status_code == 401
    assert client.get('/api/rooms/leaderboard', headers=_auth(host)).json == {'leaders': [], 'you': None}
    first = _create(client, host)
    second = _create(client, host)
    third = _create(client, host)
    with app.app_context():
        for room_id, status in [(first['id'], 'finished'), (second['id'], 'active'), (third['id'], 'cancelled')]:
            db.session.get(RoomChallenge, room_id).status = status
        db.session.get(RoomParticipant, (first['id'], 1)).score_milli_kcal = 20000
        db.session.get(RoomParticipant, (second['id'], 1)).score_milli_kcal = 35000
        db.session.get(RoomParticipant, (third['id'], 1)).score_milli_kcal = 999000
        db.session.add(RoomParticipant(room_id=first['id'], user_id=2, weight_kg=70, score_milli_kcal=55000))
        db.session.add(LiveWorkoutSession(user_id=3, total_calories=500))
        db.session.commit()
    data = client.get('/api/rooms/leaderboard', headers=_auth(host)).json
    assert [(row['user_id'], row['calories'], row['rank']) for row in data['leaders']] == [(1, 55.0, 1), (2, 55.0, 1)]
    assert data['you'] == data['leaders'][0]
    assert client.get('/api/rooms/leaderboard', headers=_auth(observer)).json['you'] is None
    assert client.get('/api/rooms/leaderboard', headers=_auth(guest)).json['you']['calories'] == 55.0


def test_leaderboard_includes_personal_rank_outside_top_ten(setup_rooms):
    app, client, (host, _, _), _ = setup_rooms
    from app.models import RoomParticipant

    room = _create(client, host)
    with app.app_context():
        db.session.get(RoomChallenge, room['id']).status = 'finished'
        db.session.get(RoomParticipant, (room['id'], 1)).score_milli_kcal = 1000
        for index in range(11):
            user = User(email=f'leader{index}@example.test', name=f'Leader {index}', password_hash='unused', weight=70)
            db.session.add(user)
            db.session.flush()
            db.session.add(RoomParticipant(room_id=room['id'], user_id=user.id, weight_kg=70, score_milli_kcal=(index + 2) * 1000))
        db.session.commit()
    data = client.get('/api/rooms/leaderboard', headers=_auth(host)).json
    assert len(data['leaders']) == 10
    assert data['you']['rank'] == 12
    assert data['you']['calories'] == 1


def test_live_leaderboard_refreshes_for_observers_and_score_retries_do_not_add_calories(setup_rooms):
    app, client, (host, guest, observer), clock = setup_rooms
    observer_socket = socketio.test_client(app, auth={'token': observer})
    room = _create(client, host)
    path = f'/api/rooms/{room["id"]}'
    client.post(f'{path}/join', headers=_auth(guest))
    client.post(f'{path}/start', headers=_auth(host))
    observer_socket.get_received()
    clock[0] += timedelta(seconds=15)
    assert client.post(f'{path}/score', headers=_auth(guest), json={'reps': 1}).status_code == 200
    assert any(event['name'] == 'rooms:leaderboard-changed' for event in observer_socket.get_received())
    before = client.get('/api/rooms/leaderboard', headers=_auth(observer)).json
    assert before['leaders'][0]['user_id'] == 2
    assert before['leaders'][0]['calories'] > 0
    client.post(f'{path}/score', headers=_auth(guest), json={'reps': 1})
    assert client.get('/api/rooms/leaderboard', headers=_auth(observer)).json == before
    assert not any(event['name'] == 'rooms:leaderboard-changed' for event in observer_socket.get_received())
    observer_socket.disconnect()


@pytest.mark.parametrize(('exercise', 'label'), [
    ('squat', 'Squats'), ('pushup', 'Pushups'), ('lunge', 'Lunges'), ('jumping_jack', 'Jumping Jacks'),
    ('high_knee', 'High Knees'), ('burpee', 'Burpees'), ('plank', 'Plank'), ('situp', 'Sit-Ups'),
    ('leg_raise', 'Leg Raises'), ('bicycle_crunch', 'Bicycle Crunches'),
])
def test_every_exercise_can_create_and_score_a_room(setup_rooms, exercise, label):
    app, client, (host, guest, _), clock = setup_rooms
    hold = exercise == 'plank'
    created = client.post('/api/rooms', headers=_auth(host), json={
        'name': 'Form practice', 'exercise': exercise, 'max_participants': 2, 'duration_minutes': 1,
        'tracking_version': 2, 'goal_type': 'hold_seconds' if hold else 'reps', 'goal_target': 4 if hold else 3,
    })
    assert created.status_code == 201, created.json
    room_id = created.json['room']['id']
    assert created.json['room']['exercise'] == exercise
    with app.app_context():
        alerts = Alert.query.filter_by(room_id=room_id, alert_type='workout_room').all()
        assert len(alerts) == 2
        assert all(label in alert.message for alert in alerts)

    path = f'/api/rooms/{room_id}'
    assert client.post(f'{path}/join', headers=_auth(guest)).status_code == 200
    assert client.post(f'{path}/start', headers=_auth(host)).status_code == 200
    clock[0] += timedelta(seconds=15)
    result = client.post(f'{path}/score', headers=_auth(guest), json={'reps': 0 if hold else 3, 'active_ms': 4000})
    assert result.status_code == 200, result.json
    room = result.json['room']
    assert room['status'] == 'finished'
    assert room['winner_id'] == 2
    assert room['participants'][0]['calories'] > 0


def test_room_competition_broadcasts_one_result_and_keeps_it_on_reconnect(setup_rooms):
    app, client, (host, guest, observer), clock = setup_rooms
    host_socket = socketio.test_client(app, auth={'token': host})
    guest_socket = socketio.test_client(app, auth={'token': guest})
    assert host_socket.is_connected() and guest_socket.is_connected()

    room = _create(client, host)
    path = f'/api/rooms/{room["id"]}'
    assert room['status'] == 'lobby'
    assert room['participants'][0]['name'] == 'Host'
    assert any(event['name'] == 'rooms:opened' for event in guest_socket.get_received())
    with app.app_context():
        assert Alert.query.filter_by(room_id=room['id'], alert_type='workout_room').count() == 2

    assert client.post(f'{path}/start', headers=_auth(host)).status_code == 409
    assert client.post(f'{path}/video-token', headers=_auth(observer)).status_code == 403
    joined = client.post(f'{path}/join', headers=_auth(guest))
    assert joined.status_code == 200
    assert client.post(f'{path}/join', headers=_auth(guest)).json['room']['revision'] == 2
    assert client.post(f'{path}/join', headers=_auth(observer)).status_code == 409
    assert client.post(f'{path}/start', headers=_auth(guest)).status_code == 403

    token_response = client.post(f'{path}/video-token', headers=_auth(guest))
    assert token_response.status_code == 200
    claims = jwt.decode(token_response.json['participant_token'], app.config['LIVEKIT_API_SECRET'], algorithms=['HS256'])
    assert claims['sub'] == joined.json['room']['participants'][1]['video_identity']
    assert claims['video']['room'] == f'burnvision-workout-{room["id"]}'
    assert claims['video']['canPublishData'] is True

    guest_socket.emit('rooms:watch', room['id'])
    assert client.post(f'{path}/start', headers=_auth(host)).json['room']['status'] == 'active'
    assert client.post(f'{path}/score', headers=_auth(guest), json={'reps': 3}).json['room']['participants'][1]['reps'] == 0

    clock[0] += timedelta(seconds=14)
    assert client.post(f'{path}/score', headers=_auth(observer), json={'reps': 5}).status_code == 403
    assert client.post(f'{path}/score', headers=_auth(guest), json={'reps': 50}).status_code == 422
    first = client.post(f'{path}/score', headers=_auth(guest), json={'reps': 2}).json['room']
    assert first['participants'][0]['reps'] == 2
    assert first['status'] == 'active'
    assert client.post(f'{path}/score', headers=_auth(guest), json={'reps': 2}).json['room']['revision'] == first['revision']
    result = client.post(f'{path}/score', headers=_auth(guest), json={'reps': 4}).json['room']
    assert result['status'] == 'finished'
    assert result['winner_id'] == 2
    assert result['participants'][0]['calories'] >= 1
    finished_events = [event['args'][0] for event in guest_socket.get_received() if event['name'] == 'rooms:state']
    assert finished_events[-1]['winner_id'] == 2
    assert client.post(f'{path}/score', headers=_auth(host), json={'reps': 4}).json['room']['winner_id'] == 2
    assert client.post(f'{path}/video-token', headers=_auth(guest)).status_code == 409
    guest_socket.disconnect()
    assert client.get(path, headers=_auth(guest)).json['room']['winner_id'] == 2
    host_socket.disconnect()


def test_lobby_leave_and_timeout_use_the_server_clock(setup_rooms):
    app, client, (host, guest, observer), clock = setup_rooms
    room = _create(client, host)
    path = f'/api/rooms/{room["id"]}'
    client.post(f'{path}/join', headers=_auth(guest))
    assert client.post(f'{path}/leave', headers=_auth(guest)).json['room']['participants'][0]['name'] == 'Host'
    assert client.post(f'{path}/join', headers=_auth(observer)).status_code == 200
    assert client.post(f'{path}/start', headers=_auth(host)).status_code == 200
    clock[0] += timedelta(minutes=3)
    result = client.get(path, headers=_auth(observer)).json['room']
    assert result['status'] == 'finished'
    assert result['winner_id'] is None
    assert result['finished_at'] == result['ends_at']
    with app.app_context():
        assert not db.session.get(RoomChallenge, room['id']).room.is_active


def test_socket_rejects_non_access_tokens(setup_rooms):
    app, _, _, _ = setup_rooms
    with app.app_context():
        refresh = create_refresh_token(identity='1')
    assert not socketio.test_client(app, auth={'token': refresh}).is_connected()
    assert not socketio.test_client(app).is_connected()


def test_tracked_solo_and_room_use_the_same_estimate_and_handle_retries(setup_rooms):
    app, client, (host, guest, _), clock = setup_rooms
    profile = client.get('/api/workout/tracking-profile', headers=_auth(guest))
    assert profile.json['gross_met']['squat'] == 3.8
    tracker_id = str(uuid4())
    tracked = {
        'weight': 70,
        'squat_reps': 2,
        'total_calories': 999,
        'start_time': '2026-01-01T17:30:00+05:30',
        'tracking': {
            'version': 2, 'session_id': tracker_id, 'elapsed_ms': 12000,
            'active_ms': {'squat': 9000}, 'untracked_ms': 1000, 'partial_reps': 2,
            'cue_counts': {'squat_depth': 2, 'lunge_chest': 1, 'situp_feet': 1, 'bicycle_reach': 1},
        },
    }
    save = '/api/workout/session/save'
    response = client.post(save, headers=_auth(guest), json=tracked)
    assert response.status_code == 201, response.json
    saved = response.json['session']
    assert saved['start_time'] == '2026-01-01T12:00:00'
    assert saved['active_minutes'] == pytest.approx(0.15)
    assert saved['total_calories'] == pytest.approx(0.5145)
    assert saved['tracking']['partial_reps'] == 2
    assert saved['tracking']['cue_counts'] == tracked['tracking']['cue_counts']
    assert response.json['ai_summary'][0].startswith('Practise reaching your selected squat depth')
    assert client.post(save, headers=_auth(guest), json=tracked).json['session']['id'] == saved['id']
    insights = client.get('/api/workout/realtime-insights', headers=_auth(guest)).json['insights']
    assert len(insights) == 1
    assert insights[0]['session_data']['id'] == saved['id']
    assert insights[0]['summary_points'] == response.json['ai_summary']
    with app.app_context():
        assert LiveWorkoutSession.query.filter_by(client_session_id=tracker_id).count() == 1
    invalid = {**tracked, 'tracking': {**tracked['tracking'], 'session_id': str(uuid4()), 'elapsed_ms': 1000}}
    assert client.post(save, headers=_auth(guest), json=invalid).status_code == 422

    creation = client.post('/api/rooms', headers=_auth(host), json={
        'name': 'Rep challenge', 'exercise': 'squat', 'max_participants': 2, 'duration_minutes': 1,
        'tracking_version': 2, 'goal_type': 'reps', 'goal_target': 2,
    })
    assert creation.status_code == 201, creation.json
    path = f'/api/rooms/{creation.json["room"]["id"]}'
    client.post(f'{path}/join', headers=_auth(guest))
    client.post(f'{path}/start', headers=_auth(host))
    clock[0] += timedelta(seconds=15)
    assert client.post(f'{path}/score', headers=_auth(guest), json={'reps': 1}).status_code == 422
    assert client.post(f'{path}/score', headers=_auth(guest), json={'reps': 1, 'active_ms': 20000}).status_code == 422
    first = client.post(f'{path}/score', headers=_auth(guest), json={'reps': 1, 'active_ms': 5000}).json['room']
    duplicate = client.post(f'{path}/score', headers=_auth(guest), json={'reps': 1, 'active_ms': 5000}).json['room']
    assert first['revision'] == duplicate['revision']
    clock[0] += timedelta(seconds=5)
    final = client.post(f'{path}/score', headers=_auth(guest), json={'reps': 2, 'active_ms': 9000}).json['room']
    assert final['winner_id'] == 2
    assert final['participants'][0]['calories'] == pytest.approx(saved['total_calories'], abs=0.001)


def test_solo_posture_evidence_is_saved_and_unassessed_scores_are_excluded(setup_rooms):
    _, client, (_, guest, _), _ = setup_rooms
    save = '/api/workout/session/save'
    headers = _auth(guest)
    tracking = {
        'version': 2, 'session_id': str(uuid4()), 'elapsed_ms': 12000,
        'active_ms': {'squat': 9000}, 'partial_reps': 1, 'form_observed_ms': 0, 'aligned_ms': 0,
        'posture': {
            'version': 1,
            'ranges': {'squat_range': {'pass': 2, 'fail': 1, 'unknown': 1}},
            'alignment': {},
        },
    }
    response = client.post(save, headers=headers, json={'weight': 70, 'squat_reps': 2, 'tracking': tracking})
    assert response.status_code == 201, response.json
    assert response.json['session']['tracking']['posture'] == tracking['posture']
    assert any('2 of 3 conclusive attempts' in line for line in response.json['ai_summary'])
    assert client.get('/api/workout/statistics', headers=headers).json['statistics']['avg_form_score'] is None

    plank_tracking = {
        'version': 2, 'session_id': str(uuid4()), 'elapsed_ms': 10000,
        'active_ms': {'plank': 8000}, 'form_observed_ms': 6000, 'aligned_ms': 4500,
        'posture': {
            'version': 1, 'ranges': {},
            'alignment': {'plank_alignment': {'pass_ms': 4500, 'fail_ms': 1500, 'unknown_ms': 4000, 'issues': 2}},
        },
    }
    response = client.post(save, headers=headers, json={'weight': 70, 'form_score': 100, 'tracking': plank_tracking})
    assert response.status_code == 201, response.json
    assert response.json['session']['plank_seconds'] == 8
    assert response.json['session']['form_score'] == 75
    assert any('75% of assessed time, with 60% set-time coverage' in line for line in response.json['ai_summary'])
    assert client.get('/api/workout/statistics', headers=headers).json['statistics']['avg_form_score'] == 75
    assert client.get('/api/workout/sessions', headers=headers).json['sessions'][0]['tracking']['posture'] == plank_tracking['posture']
    invalid = {**plank_tracking, 'session_id': str(uuid4()), 'form_observed_ms': 5000}
    assert client.post(save, headers=headers, json={'weight': 70, 'tracking': invalid}).status_code == 422


def test_plank_room_can_finish_on_tracked_hold_time(setup_rooms):
    _, client, (host, guest, _), clock = setup_rooms
    response = client.post('/api/rooms', headers=_auth(host), json={
        'name': 'Hold challenge', 'exercise': 'plank', 'max_participants': 2, 'duration_minutes': 1,
        'tracking_version': 2, 'goal_type': 'hold_seconds', 'goal_target': 4,
    })
    assert response.status_code == 201, response.json
    path = f'/api/rooms/{response.json["room"]["id"]}'
    client.post(f'{path}/join', headers=_auth(guest))
    client.post(f'{path}/start', headers=_auth(host))
    clock[0] += timedelta(seconds=12)
    final = client.post(f'{path}/score', headers=_auth(guest), json={'reps': 0, 'active_ms': 4000}).json['room']
    assert final['winner_id'] == 2
    assert final['participants'][0]['active_ms'] == 4000
    assert final['participants'][0]['reps'] == 0


def test_push_accepts_provider_subscription_and_rejects_other_destinations(setup_rooms):
    app, client, (host, guest, _), _ = setup_rooms
    app.config.update(WEB_PUSH_PUBLIC_KEY='public', WEB_PUSH_PRIVATE_KEY='private', WEB_PUSH_CONTACT='mailto:test@example.com')
    assert client.get('/api/rooms/push', headers=_auth(host)).json == {'public_key': 'public'}
    keys = {'p256dh': 'BA' + 'A' * 85, 'auth': 'A' * 22}
    push = '/api/rooms/push'
    assert client.post(push, headers=_auth(host), json={'endpoint': 'https://example.com/send', 'keys': keys}).status_code == 422
    endpoint = 'https://fcm.googleapis.com/fcm/send/example'
    assert client.post(push, headers=_auth(host), json={'endpoint': endpoint, 'keys': keys}).status_code == 204
    assert client.delete(push, headers=_auth(guest), json={'endpoint': endpoint}).status_code == 204
    with app.app_context():
        assert RoomPushSubscription.query.count() == 1
    assert client.delete(push, headers=_auth(host), json={'endpoint': endpoint}).status_code == 204
    with app.app_context():
        assert RoomPushSubscription.query.count() == 0


@pytest.mark.parametrize('exercise,alignment_rule', [
    ('lunge', 'lunge_control'), ('jumping_jack', 'jumping_jack_coordination'),
    ('high_knee', 'high_knee_control'), ('burpee', 'burpee_alignment'),
    ('situp', 'situp_support'), ('leg_raise', 'leg_raise_extension'), ('bicycle_crunch', None),
])
def test_expanded_posture_evidence_round_trips_and_enforces_totals(setup_rooms, exercise, alignment_rule):
    _, client, (_, guest, _), _ = setup_rooms
    tracking = {
        'version': 2, 'session_id': str(uuid4()), 'elapsed_ms': 10000,
        'active_ms': {exercise: 6000}, 'partial_reps': 1,
        'form_observed_ms': 4000 if alignment_rule else 0,
        'aligned_ms': 3000 if alignment_rule else 0,
        'cue_counts': {f'{exercise}_range': 1, 'alternate_sides': 1},
        'posture': {
            'version': 2,
            'ranges': {f'{exercise}_range': {'pass': 1, 'fail': 1, 'unknown': 1}},
            'alignment': {alignment_rule: {'pass_ms': 3000, 'fail_ms': 1000, 'unknown_ms': 6000, 'issues': 1}} if alignment_rule else {},
        },
    }
    payload = {'weight': 70, f'{exercise}_reps': 1, 'tracking': tracking}
    response = client.post('/api/workout/session/save', headers=_auth(guest), json=payload)
    assert response.status_code == 201, response.json
    assert response.json['session']['tracking']['posture'] == tracking['posture']
    label = exercise.replace('_', ' ').capitalize()
    assert any(label in line and '1 of 2 conclusive attempts' in line for line in response.json['ai_summary'])
    tracking['session_id'] = str(uuid4())
    tracking['posture']['ranges'][f'{exercise}_range']['pass'] = 2
    assert client.post('/api/workout/session/save', headers=_auth(guest), json=payload).status_code == 422
