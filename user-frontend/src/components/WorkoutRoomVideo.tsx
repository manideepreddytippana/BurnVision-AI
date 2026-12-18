import { useCallback, useEffect, useRef, useState } from 'react'
import {
    LiveKitRoom, RoomAudioRenderer, StartAudio, isTrackReference,
    useConnectionState, useLocalParticipant, useRoomContext, useTracks,
    type TrackReference,
} from '@livekit/components-react'
import { ConnectionState, RoomEvent, Track, type RemoteParticipant } from 'livekit-client'
import { Mic, MicOff, Video, VideoOff } from 'lucide-react'
import { Button } from './ui/button'
import { WorkoutCameraGallery } from './WorkoutCameraGallery'
import { encodeRoomPose, POSE_PACKET_BYTES, ROOM_POSE_TOPIC, type PoseLandmark, type ReceivedPoseFrame } from '../lib/roomPosePacket'
import { useRoomPose } from '../lib/useRoomPose'
import { useWorkoutVoice } from '../lib/useWorkoutVoice'
import type { TrackingUpdate } from '../lib/exerciseTracking'
import type { RoomVideoCredentials, WorkoutRoom } from '../services/rooms'

interface RoomVideoProps {
    credentials: RoomVideoCredentials
    room: WorkoutRoom
    tracking: boolean
    onProgress: (update: TrackingUpdate) => void
    onDisconnect: (message?: string) => void
}

function WorkoutVideoGrid({ room, tracking, onProgress }: Pick<RoomVideoProps, 'room' | 'tracking' | 'onProgress'>) {
    const tracks = useTracks([Track.Source.Camera], { onlySubscribed: false })
    const videoRoom = useRoomContext()
    const { localParticipant, isCameraEnabled, isMicrophoneEnabled, lastCameraError, lastMicrophoneError } = useLocalParticipant()
    const connection = useConnectionState()
    const [localVideo, setLocalVideo] = useState<HTMLVideoElement | null>(null)
    const [controlError, setControlError] = useState('')
    const [changingMicrophone, setChangingMicrophone] = useState(false)
    const microphoneChange = useRef(false)
    const frames = useRef(new Map<string, ReceivedPoseFrame>())
    const lastPublishedAt = useRef(0)
    const voice = useWorkoutVoice(tracking && isCameraEnabled && Boolean(localVideo),
        connection === ConnectionState.Connected && !isMicrophoneEnabled && !changingMicrophone)

    useEffect(() => {
        const receivedFrames = frames.current
        const receive = (packet: Uint8Array, sender?: RemoteParticipant, _kind?: unknown, topic?: string) => {
            if (topic !== ROOM_POSE_TOPIC || !sender || packet.byteLength !== POSE_PACKET_BYTES) return
            receivedFrames.set(sender.identity, { packet, receivedAt: performance.now() })
        }
        const remove = (participant: RemoteParticipant) => { receivedFrames.delete(participant.identity) }
        videoRoom.on(RoomEvent.DataReceived, receive)
        videoRoom.on(RoomEvent.ParticipantDisconnected, remove)
        return () => {
            videoRoom.off(RoomEvent.DataReceived, receive)
            videoRoom.off(RoomEvent.ParticipantDisconnected, remove)
            receivedFrames.clear()
        }
    }, [videoRoom])

    const onPose = useCallback((landmarks?: PoseLandmark[]) => {
        if (!landmarks?.length) {
            frames.current.delete(localParticipant.identity)
            return
        }
        const time = performance.now()
        const packet = encodeRoomPose(landmarks)
        frames.current.set(localParticipant.identity, { packet, receivedAt: time })
        if (videoRoom.state !== ConnectionState.Connected || !videoRoom.remoteParticipants.size
            || localParticipant.permissions?.canPublishData === false || time - lastPublishedAt.current < 80) return
        lastPublishedAt.current = time
        void localParticipant.publishData(packet, { reliable: false, topic: ROOM_POSE_TOPIC }).catch(() => {})
    }, [localParticipant, videoRoom])
    const onLocalProgress = (update: TrackingUpdate) => {
        if (!microphoneChange.current && !localParticipant.isMicrophoneEnabled) voice.update(update.correctionCode)
        onProgress(update)
    }
    const { feedback, correction } = useRoomPose(isCameraEnabled ? localVideo : null, room.exercise, tracking, onLocalProgress, onPose)
    const liveTracks = new Map<string, TrackReference>()
    for (const track of tracks) {
        if (isTrackReference(track) && track.publication.track && !track.publication.isMuted) {
            liveTracks.set(track.participant.identity, track)
        }
    }

    async function toggleMedia(kind: 'camera' | 'microphone') {
        const microphone = kind === 'microphone'
        if (microphone && microphoneChange.current) return
        setControlError('')
        if (microphone) {
            microphoneChange.current = true
            setChangingMicrophone(true)
            voice.stop()
        }
        try {
            if (microphone) await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled)
            else await localParticipant.setCameraEnabled(!isCameraEnabled)
        } catch {
            setControlError(`Could not change your ${kind}. Check your device permissions.`)
        } finally {
            if (microphone) {
                microphoneChange.current = false
                setChangingMicrophone(false)
            }
        }
    }

    return (
        <>
            <WorkoutCameraGallery room={room} tracks={liveTracks} localIdentity={localParticipant.identity}
                onLocalVideo={setLocalVideo} frames={frames} localCue={correction ? feedback : undefined} localJoint={correction} />
            <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => void toggleMedia('camera')} disabled={connection !== ConnectionState.Connected}>
                    {isCameraEnabled ? <VideoOff className="mr-2 h-4 w-4" /> : <Video className="mr-2 h-4 w-4" />}
                    {isCameraEnabled ? 'Turn camera off' : 'Turn camera on'}
                </Button>
                <Button variant="outline" size="sm" onClick={() => void toggleMedia('microphone')} disabled={connection !== ConnectionState.Connected || changingMicrophone}>
                    {isMicrophoneEnabled ? <MicOff className="mr-2 h-4 w-4" /> : <Mic className="mr-2 h-4 w-4" />}
                    {isMicrophoneEnabled ? 'Mute' : 'Unmute'}
                </Button>
                <StartAudio label="Enable room audio" className="rounded-md border px-3 text-sm" />
                {voice.available && (
                    <label className="flex min-h-9 items-center gap-2 px-2 text-sm">
                        <input type="checkbox" checked={voice.enabled} onChange={(event) => voice.setVoiceEnabled(event.target.checked)} />Voice cues
                    </label>
                )}
            </div>
            {voice.enabled && isMicrophoneEnabled && <p role="status" className="mt-2 text-sm text-muted-foreground">Mute your microphone to hear private voice cues.</p>}
            {connection !== ConnectionState.Connected && <p role="status" className="mt-3 text-sm text-muted-foreground">Connecting to room video…</p>}
            {(controlError || lastCameraError || lastMicrophoneError) && (
                <p role="alert" className="mt-3 text-sm text-destructive">
                    {controlError || 'Camera or microphone access is unavailable. Check your device permissions.'}
                </p>
            )}
            {feedback && !correction && <p className="mt-3 text-sm text-muted-foreground">{feedback}</p>}
            <RoomAudioRenderer />
        </>
    )
}

export default function WorkoutRoomVideo({ credentials, room, tracking, onProgress, onDisconnect }: RoomVideoProps) {
    return (
        <LiveKitRoom
            serverUrl={credentials.server_url}
            token={credentials.participant_token}
            connect
            video={{ resolution: { width: 640, height: 480, frameRate: 20 } }}
            audio={false}
            options={{ adaptiveStream: true, dynacast: true }}
            onError={(error) => onDisconnect(error.message)}
            onDisconnected={() => onDisconnect()}
        >
            <WorkoutVideoGrid room={room} tracking={tracking} onProgress={onProgress} />
        </LiveKitRoom>
    )
}
