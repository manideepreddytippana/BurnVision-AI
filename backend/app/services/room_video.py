import asyncio
from datetime import timedelta

from livekit import api


def _room_name(room_id):
    return f'burnvision-workout-{room_id}'


def video_settings(config):
    return config.get('LIVEKIT_URL'), config.get('LIVEKIT_API_KEY'), config.get('LIVEKIT_API_SECRET')


def participant_token(key, secret, room_id, identity, remaining_seconds):
    return (
        api.AccessToken(key, secret)
        .with_identity(identity)
        .with_ttl(timedelta(seconds=min(90, remaining_seconds)))
        .with_grants(api.VideoGrants(
            room_join=True,
            room=_room_name(room_id),
            can_publish=True,
            can_subscribe=True,
            can_publish_data=True,
            can_publish_sources=['camera', 'microphone'],
        ))
        .to_jwt()
    )


def disconnect_media(app, room_id, identity=None):
    async def disconnect():
        async with asyncio.timeout(4), api.LiveKitAPI(*video_settings(app.config)) as livekit:
            room = _room_name(room_id)
            if identity is None:
                await livekit.room.delete_room(api.DeleteRoomRequest(room=room))
            else:
                await livekit.room.remove_participant(api.RoomParticipantIdentity(room=room, identity=identity))

    try:
        asyncio.run(disconnect())
    except Exception as error:
        if getattr(error, 'code', None) != 'not_found':
            app.logger.warning('LiveKit cleanup failed for workout room %s', room_id)
