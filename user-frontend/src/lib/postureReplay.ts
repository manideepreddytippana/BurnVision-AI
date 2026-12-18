import { WORKOUT_EXERCISES, type TrackingFrame } from './exerciseTracking'
import { isPilotExercise, type PilotExercise } from './poseQuality'
import { LiveWorkoutTracker, POSTURE_VERSION } from './postureAssessment'
import { WorkoutMetrics } from './workoutMetrics'

export const MAX_REPLAY_FRAMES = 4000

export interface PostureRecording {
    version: 1
    postureVersion: number
    exercise: PilotExercise
    variant: string
    frames: { frame: TrackingFrame; active: boolean }[]
    endedAt?: number
}

export function replayPosture(recording: PostureRecording) {
    if (recording.version !== 1 || recording.postureVersion !== POSTURE_VERSION
        || !isPilotExercise(recording.exercise)
        || !Object.prototype.hasOwnProperty.call(WORKOUT_EXERCISES[recording.exercise].variants, recording.variant)
        || !Array.isArray(recording.frames) || recording.frames.length > MAX_REPLAY_FRAMES) {
        throw new Error('Unsupported posture recording.')
    }
    const tracker = new LiveWorkoutTracker(recording.exercise, recording.variant)
    const metrics = new WorkoutMetrics()
    let active = false
    let lastTime = -Infinity
    const observations = recording.frames.map(entry => {
        const { frame } = entry
        if (!Number.isFinite(frame.timestamp) || frame.timestamp <= lastTime || typeof entry.active !== 'boolean') {
            throw new Error('Recording timestamps must be strictly increasing.')
        }
        lastTime = frame.timestamp
        if (entry.active && !active) {
            tracker.startFromReadyPose()
            metrics.beginSet()
        }
        if (!entry.active && active) {
            const final = tracker.finishSet(frame.timestamp)
            if (final) metrics.add(recording.exercise, final, frame.timestamp)
            // This sample belongs to the interval after the set ended.
            active = false
            return { timestamp: frame.timestamp, active }
        }
        active = entry.active
        const update = tracker.update(frame, active)
        if (active) metrics.add(recording.exercise, update, frame.timestamp)
        return {
            timestamp: frame.timestamp, active,
            phase: update.technique?.phase, reason: update.technique?.reason,
            range: update.technique?.range, alignment: update.technique?.alignment,
            cue: update.correctionCode, rep: update.rep, activeMs: update.activeMs,
            inferenceAgeMs: frame.receivedAt === undefined ? undefined : frame.receivedAt - frame.timestamp,
        }
    })
    if (active) {
        const endedAt = recording.endedAt ?? lastTime
        if (!Number.isFinite(endedAt) || endedAt < lastTime) throw new Error('Recording end precedes its last frame.')
        const final = tracker.finishSet(endedAt)
        if (final) metrics.add(recording.exercise, final, endedAt)
    }
    return {
        exercise: recording.exercise, variant: recording.variant, postureVersion: POSTURE_VERSION,
        reps: metrics.reps[recording.exercise] ?? 0, partialReps: metrics.partialReps,
        activeMs: metrics.active[recording.exercise] ?? 0, untrackedMs: metrics.untrackedMs,
        posture: metrics.posturePayload, cues: metrics.cueCounts, observations,
    }
}
