import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { VideoTrack, type TrackReference } from '@livekit/components-react'
import { Flame, Maximize, Minimize, VideoOff } from 'lucide-react'
import { Button } from './ui/button'
import { WorkoutPoseOverlay } from './WorkoutPoseOverlay'
import { CAMERA_GAP, cameraGalleryLayout } from '../lib/roomCameraLayout'
import type { ReceivedPoseFrame } from '../lib/roomPosePacket'
import type { Joint } from '../lib/exerciseTracking'
import { useCameraFullscreen } from '../lib/useCameraFullscreen'
import { ROOM_EXERCISES, type WorkoutRoom } from '../services/rooms'

type Participant = WorkoutRoom['participants'][number]

interface CameraGalleryProps {
    room: WorkoutRoom
    tracks: Map<string, TrackReference>
    localIdentity: string
    onLocalVideo: (video: HTMLVideoElement | null) => void
    frames: RefObject<Map<string, ReceivedPoseFrame>>
    localCue?: string
    localJoint?: Joint
}

function CameraTile({ participant, track, exercise, hold, own, width, onLocalVideo, frames, cue, joint }: {
    participant: Participant
    track?: TrackReference
    exercise: string
    hold: boolean
    own: boolean
    width: number
    onLocalVideo: CameraGalleryProps['onLocalVideo']
    frames: CameraGalleryProps['frames']
    cue?: string
    joint?: Joint
}) {
    const [video, setVideo] = useState<HTMLVideoElement | null>(null)
    const attachVideo = useCallback((element: HTMLVideoElement | null) => {
        setVideo(element)
        if (own) onLocalVideo(element)
    }, [onLocalVideo, own])

    return (
        <figure
            className="relative m-0 aspect-[4/3] max-w-full shrink-0 overflow-hidden rounded-xl bg-zinc-900 text-white ring-1 ring-inset ring-white/10"
            style={{ width: width || '100%' }}
        >
            {track ? (
                <div className={`absolute inset-0 ${own ? '-scale-x-100' : ''}`}>
                    <VideoTrack trackRef={track} ref={attachVideo} playsInline className="h-full w-full object-contain" />
                    {video && <WorkoutPoseOverlay video={video} identity={participant.video_identity} frames={frames} highlightedJoint={joint} />}
                </div>
            ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 pb-12 text-xs text-zinc-300">
                    <VideoOff className="h-5 w-5" aria-hidden="true" />
                    Camera off
                </div>
            )}
            {cue && <p className="absolute left-2 right-14 top-2 w-fit rounded-md bg-black/80 px-2 py-1 text-xs text-amber-200" aria-live="polite">{cue}</p>}
            <figcaption
                className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-x-2 gap-y-1 bg-gradient-to-t from-black via-black/70 to-transparent px-2 pb-2 pt-6 leading-tight sm:px-3"
                style={{ fontSize: Math.min(22, Math.max(12, width / 28)) }}
            >
                <div className="min-w-0 flex-1 basis-24">
                    <p className="truncate font-semibold" title={participant.name}>{participant.name}{own ? ' (you)' : ''}</p>
                    <p className="truncate text-zinc-200">{exercise}</p>
                </div>
                <div className="flex flex-wrap gap-1 font-medium tabular-nums">
                    <span className="whitespace-nowrap rounded-md bg-black/70 px-1.5 py-1">
                        {hold ? `${((participant.active_ms ?? 0) / 1000).toFixed(1)} s hold` : `${participant.reps} reps`}
                    </span>
                    <span className="flex items-center gap-1 whitespace-nowrap rounded-md bg-black/70 px-1.5 py-1" title="Estimated calories">
                        <Flame className="h-[0.9em] w-[0.9em] text-amber-300" aria-hidden="true" />
                        {(Math.floor(participant.calories * 10) / 10).toFixed(1)} kcal
                    </span>
                </div>
            </figcaption>
        </figure>
    )
}

export function WorkoutCameraGallery({ room, tracks, localIdentity, onLocalVideo, frames, localCue, localJoint }: CameraGalleryProps) {
    const { stage, fullscreenButton, mode, toggleFullscreen } = useCameraFullscreen()
    const gallery = useRef<HTMLDivElement>(null)
    const [size, setSize] = useState({ width: 0, height: 0 })
    const fullscreen = mode !== null

    useEffect(() => {
        if (!gallery.current) return
        const observer = new ResizeObserver(([entry]) => {
            const { width, height } = entry.contentRect
            setSize((previous) => previous.width === width && previous.height === height ? previous : { width, height })
        })
        observer.observe(gallery.current)
        return () => observer.disconnect()
    }, [])

    const visible = room.participants
        .filter((participant) => !fullscreen || tracks.has(participant.video_identity))
        .sort((first, second) => (first.joined_at ?? '').localeCompare(second.joined_at ?? '') || first.user_id - second.user_id)
    const { columns, tileWidth } = cameraGalleryLayout(visible.length, size.width, fullscreen ? size.height : undefined)
    const rowWidth = columns * tileWidth + (columns - 1) * CAMERA_GAP
    const buttonLabel = fullscreen ? 'Exit camera fullscreen' : 'Fullscreen cameras'

    return (
        <div
            ref={stage}
            className={fullscreen ? 'fixed inset-0 z-[110] flex h-[100dvh] w-full bg-zinc-950 px-2 pb-2 pt-14 sm:px-3 sm:pb-3' : 'relative'}
            role={mode === 'page' ? 'dialog' : 'region'}
            aria-modal={mode === 'page' ? true : undefined}
            aria-label="Workout cameras"
        >
            <div ref={gallery} className={fullscreen ? 'flex min-h-0 min-w-0 flex-1 items-center justify-center' : 'w-full'}>
                {visible.length ? (
                    <div className="mx-auto flex w-full flex-wrap justify-center" style={{ gap: CAMERA_GAP, maxWidth: tileWidth ? rowWidth : undefined }}>
                        {visible.map((participant) => (
                            <CameraTile
                                key={participant.video_identity}
                                participant={participant}
                                track={tracks.get(participant.video_identity)}
                                exercise={ROOM_EXERCISES[room.exercise]}
                                hold={room.exercise === 'plank'}
                                own={participant.video_identity === localIdentity}
                                width={tileWidth}
                                onLocalVideo={onLocalVideo}
                                frames={frames}
                                cue={participant.video_identity === localIdentity ? localCue : undefined}
                                joint={participant.video_identity === localIdentity ? localJoint : undefined}
                            />
                        ))}
                    </div>
                ) : <p role="status" className="text-sm text-zinc-300">No live cameras</p>}
            </div>
            <Button
                ref={fullscreenButton}
                type="button"
                variant="ghost"
                size="icon"
                aria-label={buttonLabel}
                title={buttonLabel}
                disabled={!fullscreen && !visible.some((participant) => tracks.has(participant.video_identity))}
                onClick={() => void toggleFullscreen()}
                className="absolute right-2 top-2 h-11 w-11 border border-white/25 bg-black/75 text-white hover:bg-zinc-800 hover:text-white"
            >
                {fullscreen ? <Minimize className="h-5 w-5" aria-hidden="true" /> : <Maximize className="h-5 w-5" aria-hidden="true" />}
            </Button>
        </div>
    )
}
