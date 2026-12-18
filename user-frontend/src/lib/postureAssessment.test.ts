import { describe, expect, it } from 'vitest'
import { LiveWorkoutTracker, PostureAssessmentTracker, signedHipDeviation } from './postureAssessment'
import { WorkoutMetrics } from './workoutMetrics'
import type { PoseLandmark } from './roomPosePacket'
import type { TrackingFrame, TrackingUpdate } from './exerciseTracking'
import { replayPosture, type PostureRecording } from './postureReplay'

const last = <T,>(values: T[]) => values[values.length - 1]

function pose(points: Record<number, [number, number]>, opposite = true) {
    const landmarks: PoseLandmark[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 }))
    for (const [indexText, [x, y]] of Object.entries(points)) {
        const index = Number(indexText)
        landmarks[index] = { x, y, visibility: 0.98, presence: 0.99 }
        if (opposite) landmarks[index + 1] = { x: x + 0.025, y, visibility: 0.45, presence: 0.99 }
    }
    return landmarks
}

// Coordinates are synthetic and exercise rule behavior, including camera
// quality gates. They are not ground truth for biomechanical accuracy.
const standing = pose({ 11: [0.43, 0.20], 23: [0.44, 0.46], 25: [0.44, 0.68], 27: [0.44, 0.90] })
const deep = pose({ 11: [0.30, 0.48], 23: [0.45, 0.68], 25: [0.67, 0.68], 27: [0.60, 0.89] })
const short = pose({ 11: [0.33, 0.32], 23: [0.44, 0.55], 25: [0.58, 0.72], 27: [0.50, 0.90] })
const plank = pose({ 11: [0.20, 0.52], 23: [0.47, 0.52], 27: [0.86, 0.52], 13: [0.20, 0.70], 15: [0.20, 0.86] })
const sag = pose({ 11: [0.20, 0.52], 23: [0.47, 0.63], 27: [0.86, 0.52], 13: [0.20, 0.70], 15: [0.20, 0.86] })
const pike = pose({ 11: [0.20, 0.52], 23: [0.47, 0.41], 27: [0.86, 0.52], 13: [0.20, 0.70], 15: [0.20, 0.86] })
const pushupBottom = pose({ 11: [0.36, 0.72], 23: [0.57, 0.64], 27: [0.86, 0.52], 13: [0.20, 0.70], 15: [0.20, 0.86] })

function harness(tracker: PostureAssessmentTracker | LiveWorkoutTracker) {
    let time = 0
    const metrics = new WorkoutMetrics()
    function run(landmarks: PoseLandmark[] | undefined, frames: number, active = true, overrides: Partial<TrackingFrame> = {}) {
        const outputs: TrackingUpdate[] = []
        for (let frame = 0; frame < frames; frame++) {
            const next = tracker.update({ landmarks, aspect: 1, timestamp: time, width: 640, height: 640, ...overrides }, active)
            if (active) metrics.add(tracker.exercise, next, time)
            outputs.push(next)
            time += 50
        }
        return outputs
    }
    function calibrate(landmarks: PoseLandmark[]) {
        const results = run(landmarks, 25, false)
        expect(results[0].ready).toBe(false)
        expect(last(results).ready).toBe(true)
        tracker.startFromReadyPose()
        metrics.beginSet()
    }
    return { run, calibrate, metrics }
}

describe('live workout technique assessment', () => {
    it('requires calibration and a usable side view, even if a single visible leg could count a rep', () => {
        const tracker = new LiveWorkoutTracker('squat')
        const { run, calibrate } = harness(tracker)
        const frontal = standing.map((landmark, index) => index === 12 || index === 24 ? { ...landmark, x: landmark.x + 0.2, visibility: 0.98 } : landmark)
        expect(run(frontal, 25, false).every(update => !update.ready && update.technique?.reason === 'wrong_view')).toBe(true)
        const noOpposite = standing.map((landmark, index) => index % 2 === 0 ? { ...landmark, visibility: 0 } : landmark)
        expect(run(noOpposite, 1, false)[0].technique?.reason).toBe('wrong_view')
        calibrate(standing)
    })

    it('records distinct range outcomes for full, partial and interrupted squats', () => {
        const { run, calibrate, metrics } = harness(new LiveWorkoutTracker('squat'))
        calibrate(standing)
        const phases = [...run(deep, 15), ...run(standing, 15)]
        expect(phases.some(update => update.technique?.phase === 'descending')).toBe(true)
        expect(phases.some(update => update.technique?.phase === 'bottom')).toBe(true)
        expect(phases.some(update => update.technique?.phase === 'ascending')).toBe(true)
        expect(metrics.reps.squat).toBe(1)
        expect(metrics.posture.ranges.squat_range?.pass).toBe(1)
        run(short, 15)
        const partial = run(standing, 15)
        expect(partial.some(update => update.correctionCode === 'squat_depth')).toBe(true)
        expect(metrics.partialReps).toBe(1)
        expect(metrics.posture.ranges.squat_range?.fail).toBe(1)
        run(deep, 10)
        run(undefined, 2)
        run(standing, 30)
        expect(metrics.reps.squat).toBe(1)
        expect(metrics.posture.ranges.squat_range?.unknown).toBe(1)
    })

    it('uses a selected reduced-range target', () => {
        const { run, calibrate, metrics } = harness(new LiveWorkoutTracker('squat', 'shallow'))
        calibrate(standing)
        run(short, 15)
        run(standing, 15)
        expect(metrics.reps.squat).toBe(1)
        expect(metrics.posture.ranges.squat_range?.fail ?? 0).toBe(0)
    })

    it('counts pushup range independently of hip alignment and suppresses cues on missing data', () => {
        const { run, calibrate, metrics } = harness(new LiveWorkoutTracker('pushup'))
        calibrate(plank)
        run(pushupBottom, 15)
        run(plank, 15)
        expect(metrics.reps.pushup).toBe(1)
        const sagged = run(sag, 15)
        expect(sagged.some(update => update.correctionCode === 'raise_hips')).toBe(true)
        expect(last(sagged)?.technique?.highlight).toEqual([11, 23, 27])
        expect(last(sagged)?.technique?.targetLine).toEqual([11, 27])
        const missing = run(undefined, 1)[0]
        expect(missing.correctionCode).toBeUndefined()
        expect(missing.technique?.alignment?.status).toBe('unknown')
        expect(metrics.posture.alignment.pushup_alignment?.unknown_ms).toBeGreaterThan(0)
    })

    it('distinguishes hip directions, requires persistent evidence, and accounts for unknown time', () => {
        const { run, calibrate, metrics } = harness(new LiveWorkoutTracker('plank'))
        calibrate(plank)
        expect(run(sag, 3).every(update => update.correctionCode === undefined)).toBe(true)
        expect(last(run(plank, 10))?.technique?.alignment?.status).toBe('pass')
        expect(last(run(sag, 15))?.correctionCode).toBe('raise_hips')
        expect(last(run(pike, 15))?.correctionCode).toBe('lower_hips')
        expect(last(run(plank, 15))?.correctionCode).toBeUndefined()
        const totals = metrics.posturePayload.alignment.plank_alignment!
        expect(totals.pass_ms).toBeGreaterThan(0)
        expect(totals.fail_ms).toBeGreaterThan(0)
        expect(totals.unknown_ms).toBeGreaterThan(0)
        expect(totals.issues).toBe(2)
        expect(totals.pass_ms + totals.fail_ms + totals.unknown_ms).toBe(58 * 50)
    })

    it('invalidates calibration when frame dimensions change or a required point becomes unreliable', () => {
        const { run, calibrate } = harness(new LiveWorkoutTracker('plank'))
        calibrate(plank)
        const resized = run(sag, 1, true, { width: 1280, height: 1280 })[0]
        expect(resized.technique?.reason).toBe('unstable')
        expect(resized.correctionCode).toBeUndefined()
        calibrate(plank)
        const obscured = plank.map((point, index) => index === 27 ? { ...point, presence: 0.1 } : point)
        expect(run(obscured, 1)[0].technique?.reason).toBe('occluded')
    })

    it('preserves hip deviation direction for either facing direction', () => {
        const shoulder = { x: 0.2, y: 0.5 }
        const hip = { x: 0.5, y: 0.6 }
        const foot = { x: 0.8, y: 0.5 }
        const mirror = (point: { x: number; y: number }) => ({ x: 1 - point.x, y: point.y })
        expect(signedHipDeviation(shoulder, hip, foot)).toBeGreaterThan(0)
        expect(signedHipDeviation(mirror(shoulder), mirror(hip), mirror(foot))).toBeCloseTo(signedHipDeviation(shoulder, hip, foot)!)
    })

    it('replays a captured set and accounts for delayed observations and the unobserved tail', () => {
        const recording: PostureRecording = {
            version: 1, postureVersion: 1, exercise: 'plank', variant: 'standard',
            frames: Array.from({ length: 50 }, (_, index) => ({
                active: index >= 25,
                frame: { aspect: 1, timestamp: index * 50, receivedAt: index * 50 + (index === 49 ? 400 : 20), landmarks: plank },
            })),
            endedAt: 2700,
        }
        const result = replayPosture(recording)
        expect(result.posture.alignment.plank_alignment?.unknown_ms).toBe(300)
        expect(result.posture.alignment.plank_alignment?.pass_ms).toBe(1200)
        expect(last(result.observations).reason).toBe('stale')
    })
})
