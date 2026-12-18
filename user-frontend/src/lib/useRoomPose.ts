import { useEffect, useRef, useState } from 'react'
import type { RoomExercise } from '../services/rooms'
import type { PoseLandmark } from './roomPosePacket'
import { ExerciseTracker, WORKOUT_EXERCISES, type TrackingUpdate } from './exerciseTracking'
import { useWorkoutPose } from './useWorkoutPose'

export function useRoomPose(
    video: HTMLVideoElement | null,
    exercise: RoomExercise,
    tracking: boolean,
    onProgress: (update: TrackingUpdate) => void,
    onPose: (landmarks?: PoseLandmark[]) => void,
) {
    const [update, setUpdate] = useState<TrackingUpdate>()
    const inspector = useRef<{ exercise: RoomExercise; active: boolean; tracker: ExerciseTracker }>()
    useEffect(() => {
        inspector.current = undefined
        setUpdate(undefined)
        return () => onPose()
    }, [video, onPose])

    const state = useWorkoutPose(video, (frame) => {
        if (inspector.current?.exercise !== exercise || inspector.current.active !== tracking) {
            inspector.current = { exercise, active: tracking, tracker: new ExerciseTracker(exercise) }
        }
        onPose(frame.landmarks)
        const next = inspector.current.tracker.update(frame, tracking)
        if (tracking) onProgress(next)
        setUpdate(next)
    })

    return {
        feedback: !video ? '' : state === 'loading' ? 'Loading pose tracking…'
            : state === 'error' ? 'Pose tracking stopped. Turn your camera off and on to retry.'
                : update?.feedback ?? WORKOUT_EXERCISES[exercise].view,
        correction: video ? update?.correction : undefined,
    }
}

