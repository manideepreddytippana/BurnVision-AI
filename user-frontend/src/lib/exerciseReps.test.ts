import { describe, expect, it } from 'vitest'
import { ExerciseTracker, hipAlignment, type TrackingUpdate } from './exerciseTracking'
import type { PoseLandmark } from './roomPosePacket'
import { activeCalories, WorkoutMetrics } from './workoutMetrics'
import { WorkoutStartCountdown } from './workoutStartCountdown'

function skeleton(points: Record<number, [number, number]>): PoseLandmark[] {
    return Array.from({ length: 33 }, (_, index) => {
        const point = points[index]
        return point ? { x: point[0], y: point[1], visibility: 1 } : { x: 0, y: 0, visibility: 0 }
    })
}

const standing = skeleton({ 11: [0.45, 0.28], 23: [0.46, 0.52], 25: [0.47, 0.71], 27: [0.46, 0.9] })
const squatDepth = skeleton({ 11: [0.37, 0.42], 23: [0.44, 0.68], 25: [0.63, 0.69], 27: [0.56, 0.88] })
const shallow = skeleton({ 11: [0.40, 0.35], 23: [0.45, 0.57], 25: [0.57, 0.72], 27: [0.54, 0.90] })
const plank = skeleton({ 11: [0.24, 0.57], 13: [0.24, 0.74], 15: [0.24, 0.86], 23: [0.52, 0.57], 27: [0.86, 0.57] })
const sag = skeleton({ 11: [0.24, 0.57], 13: [0.24, 0.74], 15: [0.24, 0.86], 23: [0.52, 0.70], 27: [0.86, 0.57] })
const pike = skeleton({ 11: [0.24, 0.57], 13: [0.24, 0.74], 15: [0.24, 0.86], 23: [0.52, 0.45], 27: [0.86, 0.57] })

function replay(tracker: ExerciseTracker, runs: { pose?: PoseLandmark[]; frames: number }[], frameMs = 50) {
    let time = 0
    const results: TrackingUpdate[] = []
    for (const { pose, frames } of runs) {
        for (let frame = 0; frame < frames; frame += 1) {
            results.push(tracker.update({ landmarks: pose, aspect: 1, timestamp: time }, true))
            time += frameMs
        }
    }
    return results
}

describe('shared exercise tracker', () => {
    it('provides a short camera prompt only when the athlete needs to act', () => {
        const tracker = new ExerciseTracker('squat')
        expect(tracker.update({ aspect: 1, timestamp: 0 }, false).prompt).toBe('Stand sideways in view')
        const ready = tracker.update({ landmarks: standing, aspect: 1, timestamp: 50 }, false)
        expect(ready.ready).toBe(true)
        expect(ready.prompt).toBeUndefined()
        tracker.startFromReadyPose()
        const active = tracker.update({ landmarks: standing, aspect: 1, timestamp: 100 }, true)
        expect(active.prompt).toBeUndefined()
        expect(tracker.update({ aspect: 1, timestamp: 150 }, true).prompt).toBe('Move fully into view')
    })
    it('requires a ready position, reaches squat depth and counts a full return once', () => {
        const result = replay(new ExerciseTracker('squat'), [
            { pose: squatDepth, frames: 10 }, { pose: standing, frames: 10 },
            { pose: squatDepth, frames: 10 }, { pose: standing, frames: 20 },
        ])
        expect(result.flatMap((tick) => tick.rep ?? []).map((rep) => rep.complete)).toEqual([true])
        expect(result.reduce((total, tick) => total + tick.activeMs, 0)).toBeGreaterThan(0)
    })

    it('records a partial squat and abandons an attempt when the pose disappears', () => {
        const partial = replay(new ExerciseTracker('squat'), [
            { pose: standing, frames: 8 }, { pose: shallow, frames: 10 }, { pose: standing, frames: 10 },
        ])
        expect(partial.flatMap((tick) => tick.rep ?? []).map((rep) => rep.complete)).toEqual([false])
        const lost = replay(new ExerciseTracker('squat'), [
            { pose: standing, frames: 10 }, { pose: squatDepth, frames: 10 },
            { frames: 14 }, { pose: standing, frames: 12 },
        ])
        expect(lost.every((tick) => !tick.rep)).toBe(true)
        expect(lost.reduce((total, tick) => total + tick.untrackedMs, 0)).toBeGreaterThanOrEqual(700)
    })

    it('coaches squat depth after two short reps and clears once the target is reached', () => {
        const middleDepth = skeleton({ 11: [0.39, 0.38], 23: [0.44, 0.58], 25: [0.60, 0.70], 27: [0.55, 0.88] })
        const attempts = [
            { pose: standing, frames: 10 }, { pose: middleDepth, frames: 10 }, { pose: standing, frames: 10 },
            { pose: middleDepth, frames: 10 }, { pose: standing, frames: 10 },
        ]
        const standard = replay(new ExerciseTracker('squat'), [...attempts, { pose: squatDepth, frames: 10 }, { pose: standing, frames: 10 }])
        expect(standard.slice(0, 40).some((tick) => tick.correctionCode)).toBe(false)
        expect(standard[49].correctionCode).toBe('squat_depth')
        expect(standard[59].correctionCode).toBeUndefined()
        expect(standard.flatMap((tick) => tick.rep ?? []).map((rep) => rep.complete)).toEqual([false, false, true])
        const reduced = replay(new ExerciseTracker('squat', 'shallow'), attempts)
        expect(reduced.some((tick) => tick.correctionCode)).toBe(false)
        expect(reduced.flatMap((tick) => tick.rep ?? []).map((rep) => rep.complete)).toEqual([true, true])
    })

    it('suppresses squat depth coaching when the camera misses part of an attempt', () => {
        const samples = replay(new ExerciseTracker('squat'), [
            { pose: standing, frames: 10 }, { pose: shallow, frames: 10 }, { pose: standing, frames: 10 },
            { pose: shallow, frames: 10 }, { frames: 3 }, { pose: standing, frames: 10 },
        ])
        expect(samples.some((tick) => tick.correctionCode === 'squat_depth')).toBe(false)
    })

    it('keeps measuring the same side until the squat finishes', () => {
        const bottomWithVisibleFarSide = skeleton({
            11: [0.37, 0.42], 23: [0.44, 0.68], 25: [0.63, 0.69], 27: [0.56, 0.88],
            12: [0.40, 0.28], 24: [0.41, 0.52], 26: [0.42, 0.71], 28: [0.41, 0.9],
        })
        for (const index of [11, 23, 25, 27]) bottomWithVisibleFarSide[index].visibility = 0.65
        const result = replay(new ExerciseTracker('squat'), [
            { pose: standing, frames: 10 }, { pose: squatDepth, frames: 9 },
            { pose: bottomWithVisibleFarSide, frames: 10 }, { pose: standing, frames: 12 },
        ])
        expect(result.slice(0, 29).every((tick) => !tick.rep)).toBe(true)
        expect(result.flatMap((tick) => tick.rep ?? [])).toEqual([
            expect.objectContaining({ complete: true, side: undefined }),
        ])
    })

    it('distinguishes raised and lowered hips on either side view', () => {
        const shoulder = { x: 0.25, y: 0.5 }
        const foot = { x: 0.9, y: 0.5 }
        const hip = { x: 0.55, y: 0.6 }
        expect(hipAlignment(shoulder, hip, foot)).toBeGreaterThan(0)
        expect(hipAlignment(foot, hip, shoulder)).toBeGreaterThan(0)
        const cues = replay(new ExerciseTracker('plank'), [{ pose: sag, frames: 12 }, { pose: pike, frames: 12 }])
        expect(cues.some((tick) => tick.correctionCode === 'raise_hips')).toBe(true)
        expect(cues.some((tick) => tick.correctionCode === 'lower_hips')).toBe(true)
        expect(cues.every((tick) => tick.holdMs === 0)).toBe(true)
    })

    it('corrects excessive torso lean only during a visible lunge', () => {
        const standing = skeleton({
            11: [0.45, 0.25], 12: [0.48, 0.26], 23: [0.46, 0.49], 24: [0.49, 0.50],
            25: [0.46, 0.69], 26: [0.49, 0.70], 27: [0.46, 0.90], 28: [0.49, 0.90],
        })
        const split: Record<number, [number, number]> = {
            23: [0.46, 0.53], 24: [0.49, 0.54], 25: [0.64, 0.68], 26: [0.30, 0.70],
            27: [0.62, 0.90], 28: [0.28, 0.90],
        }
        const forward = skeleton({ ...split, 11: [0.60, 0.41], 12: [0.64, 0.42] })
        const upright = skeleton({ ...split, 11: [0.46, 0.31], 12: [0.49, 0.32] })
        const lowered = skeleton({ ...split, 11: [0.46, 0.43], 12: [0.49, 0.44], 23: [0.46, 0.66], 24: [0.49, 0.65] })
        const results = replay(new ExerciseTracker('lunge'), [
            { pose: standing, frames: 10 }, { pose: forward, frames: 12 }, { pose: upright, frames: 10 },
            { pose: lowered, frames: 10 }, { pose: standing, frames: 10 },
        ])
        expect(results.slice(0, 10).some((tick) => tick.correctionCode)).toBe(false)
        expect(results[21].correctionCode).toBe('lunge_chest')
        expect(results[31].correctionCode).toBeUndefined()
        expect(results.flatMap((tick) => tick.rep ?? []).some((rep) => rep.complete)).toBe(true)
    })

    it('corrects hip height during the supported phase of a step-back burpee', () => {
        const standing = skeleton({
            11: [0.48, 0.26], 13: [0.49, 0.42], 15: [0.51, 0.59], 23: [0.48, 0.49], 25: [0.49, 0.70], 27: [0.48, 0.90],
        })
        const crouched = skeleton({
            11: [0.36, 0.45], 13: [0.37, 0.65], 15: [0.39, 0.84], 23: [0.48, 0.65], 25: [0.62, 0.70], 27: [0.55, 0.89],
        })
        const supported: Record<number, [number, number]> = {
            11: [0.24, 0.57], 13: [0.24, 0.74], 15: [0.24, 0.86], 27: [0.86, 0.57],
        }
        const sag = skeleton({ ...supported, 23: [0.52, 0.69], 25: [0.69, 0.62] })
        const highHips = skeleton({ ...supported, 23: [0.52, 0.44], 25: [0.69, 0.505] })
        const aligned = skeleton({ ...supported, 23: [0.52, 0.57], 25: [0.69, 0.57] })
        const results = replay(new ExerciseTracker('burpee'), [
            { pose: standing, frames: 10 }, { pose: crouched, frames: 10 }, { pose: sag, frames: 12 },
            { pose: highHips, frames: 12 }, { pose: aligned, frames: 10 }, { pose: standing, frames: 10 },
        ])
        expect(results.slice(0, 20).some((tick) => tick.correctionCode)).toBe(false)
        expect(results[31].correctionCode).toBe('raise_hips')
        expect(results[43].correctionCode).toBe('lower_hips')
        expect(results[53].correctionCode).toBeUndefined()
        expect(results.flatMap((tick) => tick.rep ?? []).map((rep) => rep.complete)).toEqual([true])
    })

    it('detects a rising foot during a sit-up and stops coaching after it lowers', () => {
        const base: Record<number, [number, number]> = { 23: [0.47, 0.70], 25: [0.62, 0.53], 27: [0.73, 0.72] }
        const ready = skeleton({ ...base, 11: [0.23, 0.70] })
        const raised = skeleton({ ...base, 11: [0.49, 0.46], 27: [0.73, 0.65] })
        const planted = skeleton({ ...base, 11: [0.49, 0.46] })
        const shiftedCamera = skeleton({ 11: [0.49, 0.36], 23: [0.47, 0.60], 25: [0.62, 0.43], 27: [0.73, 0.62] })
        const results = replay(new ExerciseTracker('situp'), [
            { pose: ready, frames: 10 }, { pose: shiftedCamera, frames: 12 }, { pose: raised, frames: 12 },
            { pose: planted, frames: 10 }, { pose: ready, frames: 10 },
        ])
        expect(results.slice(0, 22).some((tick) => tick.correctionCode)).toBe(false)
        expect(results[33].correctionCode).toBe('situp_feet')
        expect(results[43].correctionCode).toBeUndefined()
        expect(results.flatMap((tick) => tick.rep ?? []).some((rep) => rep.complete)).toBe(true)
        const interrupted = replay(new ExerciseTracker('situp'), [
            { pose: ready, frames: 10 }, { frames: 1 }, { pose: raised, frames: 12 },
        ])
        expect(interrupted.some((tick) => tick.correctionCode)).toBe(false)
    })

    it('coaches bicycle range after repeated short reaches with both shoulders visible', () => {
        const base: Record<number, [number, number]> = {
            11: [0.30, 0.55], 12: [0.27, 0.66], 13: [0.26, 0.75], 14: [0.35, 0.52],
            23: [0.53, 0.64], 24: [0.49, 0.74], 25: [0.68, 0.48], 26: [0.68, 0.81],
        }
        const neutral = skeleton(base)
        const short = skeleton({ ...base, 25: [0.54, 0.53] })
        const reached = skeleton({ ...base, 25: [0.49, 0.54] })
        const results = replay(new ExerciseTracker('bicycle_crunch'), [
            { pose: neutral, frames: 10 }, { pose: short, frames: 10 }, { pose: neutral, frames: 10 },
            { pose: short, frames: 10 }, { pose: neutral, frames: 10 }, { pose: reached, frames: 10 }, { pose: neutral, frames: 10 },
        ])
        expect(results.slice(0, 40).some((tick) => tick.correctionCode)).toBe(false)
        expect(results[49].correctionCode).toBe('bicycle_reach')
        expect(results[59].correctionCode).toBeUndefined()
        expect(results.flatMap((tick) => tick.rep ?? []).map((rep) => rep.complete)).toEqual([false, false, true])
        const turned = skeleton({ ...base, 12: [0.29, 0.56], 25: [0.54, 0.53] })
        const obscured = replay(new ExerciseTracker('bicycle_crunch'), [
            { pose: neutral, frames: 10 }, { pose: turned, frames: 10 }, { pose: neutral, frames: 10 },
            { pose: turned, frames: 10 }, { pose: neutral, frames: 10 },
        ])
        expect(obscured.some((tick) => tick.correctionCode)).toBe(false)
    })

    it('retains hip coaching through push-up movement', () => {
        const sagging = skeleton({ 11: [0.36, 0.68], 13: [0.24, 0.74], 15: [0.24, 0.86], 23: [0.52, 0.77], 27: [0.86, 0.57] })
        const result = replay(new ExerciseTracker('pushup'), [{ pose: plank, frames: 10 }, { pose: sagging, frames: 12 }])
        expect(result[21].correctionCode).toBe('raise_hips')
    })

    it('retains arm height coaching for jumping jacks', () => {
        const base: Record<number, [number, number]> = {
            11: [0.40, 0.24], 12: [0.60, 0.24], 23: [0.43, 0.52], 24: [0.57, 0.52],
            15: [0.36, 0.61], 16: [0.64, 0.61], 27: [0.46, 0.90], 28: [0.54, 0.90],
        }
        const feetOpen = skeleton({ ...base, 27: [0.30, 0.90], 28: [0.70, 0.90] })
        const result = replay(new ExerciseTracker('jumping_jack'), [{ pose: skeleton(base), frames: 10 }, { pose: feetOpen, frames: 12 }])
        expect(result[21].correctionCode).toBe('raise_arms')
    })

    it('retains torso centering coaching for high knees', () => {
        const base: Record<number, [number, number]> = {
            11: [0.40, 0.24], 12: [0.60, 0.24], 23: [0.43, 0.50], 24: [0.57, 0.50], 25: [0.43, 0.74], 26: [0.57, 0.74],
        }
        const leaned = skeleton({ ...base, 11: [0.52, 0.24], 12: [0.72, 0.24], 25: [0.42, 0.46] })
        const result = replay(new ExerciseTracker('high_knee'), [{ pose: skeleton(base), frames: 10 }, { pose: leaned, frames: 12 }])
        expect(result[21].correctionCode).toBe('steady_torso')
    })

    it('retains knee extension coaching for leg raises', () => {
        const base: Record<number, [number, number]> = { 11: [0.24, 0.66], 23: [0.50, 0.66], 25: [0.66, 0.67], 27: [0.86, 0.70] }
        const bent = skeleton({ ...base, 25: [0.60, 0.54], 27: [0.59, 0.39] })
        const result = replay(new ExerciseTracker('leg_raise'), [{ pose: skeleton(base), frames: 10 }, { pose: bent, frames: 12 }])
        expect(result[21].correctionCode).toBe('straighten_legs')
    })

    it('counts elapsed plank time at different sample rates and accumulates two holds', () => {
        function durations(fps: number) {
            const results = replay(new ExerciseTracker('plank'), [
                { pose: plank, frames: fps * 2 }, { frames: fps },
                { pose: plank, frames: fps * 2 },
            ], 1000 / fps)
            return results.reduce((duration, update) => duration + update.holdMs, 0)
        }
        expect(durations(15)).toBeGreaterThan(3500)
        expect(durations(30)).toBeGreaterThan(3500)
        expect(Math.abs(durations(15) - durations(30))).toBeLessThan(150)
    })

    it('counts the alternating knee lift only after the raised knee returns', () => {
        const position: Record<number, [number, number]> = {
            11: [0.40, 0.24], 12: [0.60, 0.24], 23: [0.43, 0.50], 24: [0.57, 0.50],
            25: [0.43, 0.74], 26: [0.57, 0.74],
        }
        const neutral = skeleton(position)
        const left = skeleton({ ...position, 25: [0.42, 0.46] })
        const right = skeleton({ ...position, 26: [0.58, 0.46] })
        const result = replay(new ExerciseTracker('high_knee'), [
            { pose: neutral, frames: 10 }, { pose: left, frames: 16 },
            { pose: neutral, frames: 10 }, { pose: right, frames: 16 }, { pose: neutral, frames: 10 },
        ])
        expect(result.flatMap((tick) => tick.rep ?? []).filter((rep) => rep.complete).map((rep) => rep.side)).toEqual(['left', 'right'])
    })

    it('counts the first squat when the athlete moves immediately after the countdown', () => {
        const tracker = new ExerciseTracker('squat')
        const countdown = new WorkoutStartCountdown()
        for (let timestamp = 0; timestamp <= 3400; timestamp += 50) {
            const frame = tracker.update({ landmarks: standing, aspect: 1, timestamp }, false)
            expect(frame.activeMs).toBe(0)
            countdown.update(timestamp, frame.ready)
        }
        expect(countdown.seconds).toBe(0)
        tracker.startFromReadyPose()
        const results = Array.from({ length: 20 }, (_, index) => tracker.update({
            landmarks: index < 10 ? squatDepth : standing, aspect: 1, timestamp: 3450 + index * 50,
        }, true))
        expect(results.flatMap((update) => update.rep ?? []).map((rep) => rep.complete)).toEqual([true])
    })

    it('aggregates active time and calories independently from partial rep counts', () => {
        const totals = new WorkoutMetrics()
        const samples = replay(new ExerciseTracker('squat'), [
            { pose: standing, frames: 8 }, { pose: shallow, frames: 10 }, { pose: standing, frames: 10 },
        ])
        samples.forEach((sample, index) => totals.add('squat', sample, index * 50))
        expect(totals.partialReps).toBe(1)
        expect(totals.reps.squat).toBeUndefined()
        expect(totals.active.squat).toBeGreaterThan(0)
        const profile = { version: 2, gross_met: { squat: 3.8 } } as Parameters<typeof activeCalories>[0]
        expect(activeCalories(profile, 'squat', 70, 60_000)).toBeCloseTo(3.43)
    })
})

describe('workout start countdown', () => {
    it('waits for a stable pose and restarts after the person leaves the frame', () => {
        const countdown = new WorkoutStartCountdown()
        expect(countdown.update(0, false)).toBeNull()
        expect(countdown.update(300, true)).toBeNull()
        expect(countdown.update(700, true)).toBe(3)
        expect(countdown.update(850, false)).toBeNull()
        expect(countdown.update(1300, true)).toBeNull()
        expect(countdown.update(1700, true)).toBe(3)
        for (let time = 1800; time < 4700; time += 100) countdown.update(time, true)
        expect(countdown.seconds).toBe(1)
        expect(countdown.update(4700, true)).toBe(0)
    })

    it('does not finish a countdown across a camera frame gap', () => {
        const countdown = new WorkoutStartCountdown()
        countdown.update(0, true)
        expect(countdown.update(400, true)).toBe(3)
        expect(countdown.update(4500, true)).toBeNull()
        expect(countdown.update(4900, true)).toBe(3)
    })
})

