import { describe, expect, it } from 'vitest'
import { LiveWorkoutTracker } from './postureAssessment'
import { WorkoutMetrics } from './workoutMetrics'
import type { ExerciseId, TrackingFrame, TrackingUpdate } from './exerciseTracking'
import type { PoseLandmark } from './roomPosePacket'
import { replayPosture } from './postureReplay'

type Points = Record<number, [number, number]>
function pose(points: Points, side = false): PoseLandmark[] {
    const result = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0, presence: 0.99 }))
    for (const [i, [x, y]] of Object.entries(points)) {
        result[+i] = { x, y, visibility: 0.98, presence: 0.99 }
        if (side) result[+i + 1] = { x: x + 0.025, y, visibility: 0.45, presence: 0.99 }
    }
    return result
}
const front: Points = { 11: [.4,.24], 12: [.6,.24], 23: [.43,.50], 24: [.57,.50], 25: [.43,.74], 26: [.57,.74], 27: [.46,.90], 28: [.54,.90], 15: [.36,.61], 16: [.64,.61] }
const standing: Points = { 11: [.48,.26], 13: [.49,.42], 15: [.51,.59], 23: [.48,.49], 25: [.49,.70], 27: [.48,.90] }
const crouch: Points = { 11: [.36,.45], 13: [.37,.65], 15: [.39,.84], 23: [.48,.65], 25: [.62,.70], 27: [.55,.89] }
const plank: Points = { 11: [.24,.57], 13: [.24,.74], 15: [.24,.86], 23: [.52,.57], 25: [.69,.57], 27: [.86,.57] }
const lunge: Points = {11:[.45,.25],12:[.48,.26],23:[.46,.49],24:[.49,.50],25:[.46,.69],26:[.49,.70],27:[.46,.90],28:[.49,.90]}
const floor: Points = {11:[.23,.70],23:[.47,.70],25:[.62,.53],27:[.73,.72]}
const legs: Points = {11:[.24,.66],23:[.50,.66],25:[.66,.67],27:[.86,.70]}
const bicycle: Points = {11:[.30,.55],12:[.27,.66],13:[.26,.75],14:[.35,.52],23:[.53,.64],24:[.49,.74],25:[.68,.48],26:[.68,.81]}
const cases: { exercise: ExerciseId; ready: PoseLandmark[]; target: PoseLandmark[]; partial: PoseLandmark[] }[] = [
    {exercise:'lunge',ready:pose(lunge),target:pose({...lunge,11:[.46,.43],12:[.49,.44],23:[.46,.66],24:[.49,.65],25:[.64,.68],26:[.30,.70],27:[.62,.90],28:[.28,.90]}),partial:pose({...lunge,11:[.46,.31],12:[.49,.32],23:[.46,.53],24:[.49,.54],25:[.64,.68],26:[.30,.70],27:[.62,.90],28:[.28,.90]})},
    {exercise:'jumping_jack',ready:pose(front),target:pose({...front,27:[.30,.90],28:[.70,.90],15:[.25,.10],16:[.75,.10]}),partial:pose({...front,27:[.30,.90],28:[.70,.90]})},
    {exercise:'high_knee',ready:pose(front),target:pose({...front,25:[.42,.46]}),partial:pose({...front,25:[.43,.55]})},
    {exercise:'burpee',ready:pose(standing,true),target:pose(plank,true),partial:pose(crouch,true)},
    {exercise:'situp',ready:pose(floor,true),target:pose({...floor,11:[.49,.46]},true),partial:pose({...floor,11:[.25,.61]},true)},
    {exercise:'leg_raise',ready:pose(legs,true),target:pose({...legs,25:[.50,.49],27:[.50,.30]},true),partial:pose({...legs,25:[.56,.55],27:[.63,.43]},true)},
    {exercise:'bicycle_crunch',ready:pose(bicycle),target:pose({...bicycle,25:[.47,.54]}),partial:pose({...bicycle,25:[.54,.53]})},
]
function harness(exercise: ExerciseId, variant = 'standard') {
    const tracker = new LiveWorkoutTracker(exercise, variant), metrics = new WorkoutMetrics()
    let time = 0
    const run = (landmarks: PoseLandmark[] | undefined, count = 15, active = true, overrides: Partial<TrackingFrame> = {}) => {
        const outputs: TrackingUpdate[] = []
        for (let i = 0; i < count; i++) {
            const update = tracker.update({landmarks,aspect:1,timestamp:time,width:640,height:640,...overrides},active)
            if (active) metrics.add(exercise,update,time)
            outputs.push(update); time += 50
        }
        return outputs
    }
    const calibrate = (landmarks: PoseLandmark[]) => {
        const outputs = run(landmarks,25,false)
        expect(outputs[0].ready).toBe(false)
        expect(outputs[outputs.length - 1]?.ready).toBe(true)
        tracker.startFromReadyPose(); metrics.beginSet()
    }
    return {tracker,metrics,run,calibrate}
}

describe.each(cases)('$exercise extended assessment', ({exercise,ready,target,partial}) => {
    it('calibrates, records a complete movement and an independent range result', () => {
        const h = harness(exercise); h.calibrate(ready)
        if (exercise === 'burpee') h.run(pose(crouch,true))
        const moving = h.run(target)
        if (exercise === 'burpee') h.run(pose(crouch,true))
        const returning = h.run(ready)
        expect(moving.some(u => u.technique?.phase !== 'ready')).toBe(true)
        expect(h.metrics.reps[exercise]).toBe(1)
        expect(returning.some(u => u.technique?.rangeOutcome?.status === 'pass')).toBe(true)
    })
    it('records a partial range and suppresses all corrections after tracking loss', () => {
        const h = harness(exercise); h.calibrate(ready)
        h.run(partial); h.run(ready)
        expect(h.metrics.partialReps).toBe(1)
        expect(Object.values(h.metrics.posture.ranges)[0]?.fail).toBe(1)
        h.run(target)
        const lost = h.run(undefined,1)[0]
        expect(lost.correctionCode).toBeUndefined()
        expect(lost.technique?.calibrated).toBe(false)
        expect(lost.technique?.rangeOutcome?.status).toBe('unknown')
        expect(h.run(ready,5).every(u => !u.rep)).toBe(true)
    })
    it('rejects stale frames, changed dimensions, and missing required joints', () => {
        const h = harness(exercise); h.calibrate(ready)
        expect(h.run(target,1,true,{trackingIssue:'stale'})[0].technique?.reason).toBe('stale')
        h.calibrate(ready)
        expect(h.run(ready,1,true,{width:1280})[0].technique?.reason).toBe('unstable')
        h.calibrate(ready)
        const hidden = ready.map(p => ({...p,presence:0.1}))
        expect(h.run(hidden,1)[0].technique?.reason).toBe('occluded')
    })
    it('preserves assessment when facing the opposite direction', () => {
        const mirror = (points: PoseLandmark[]) => points.map(p => ({...p,x:1-p.x}))
        const h = harness(exercise); h.calibrate(mirror(ready))
        if (exercise === 'burpee') h.run(mirror(pose(crouch,true)))
        h.run(mirror(target))
        if (exercise === 'burpee') h.run(mirror(pose(crouch,true)))
        h.run(mirror(ready))
        expect(h.metrics.reps[exercise]).toBe(1)
    })
    it('withholds calibration for an unsuitable projected view', () => {
        const wrong = ready.map(p => ({...p}))
        const front = exercise === 'jumping_jack' || exercise === 'high_knee'
        for (const i of [11,23]) {
            wrong[i + 1] = {...wrong[i], x:wrong[i].x + (front || exercise === 'bicycle_crunch' ? 0.005 : 0.25), visibility:0.98}
        }
        const h = harness(exercise)
        expect(h.run(wrong,25,false).every(u => !u.ready && u.technique?.reason === 'wrong_view')).toBe(true)
    })
})

describe('phase-specific evidence', () => {
    it('requires crouch before supported plank for a full burpee', () => {
        const h = harness('burpee'); h.calibrate(pose(standing,true))
        h.run(pose(plank,true)); h.run(pose(standing,true))
        expect(h.metrics.reps.burpee ?? 0).toBe(0)
        expect(h.metrics.partialReps).toBe(1)
    })
    it('requires alternation while keeping a repeated side uncertain', () => {
        const h = harness('high_knee'); h.calibrate(pose(front))
        h.run(pose({...front,25:[.42,.46]})); h.run(pose(front))
        h.run(pose({...front,25:[.42,.46]})); const repeat = h.run(pose(front))
        expect(repeat.some(u => u.correctionCode === 'alternate_sides')).toBe(true)
        h.run(pose({...front,26:[.58,.46]})); h.run(pose(front))
        expect(h.metrics.reps.high_knee).toBe(2)
        expect(h.metrics.posture.ranges.high_knee_range?.unknown).toBe(1)
    })
    it.each(['lunge','jumping_jack','high_knee','burpee','situp','leg_raise'] as const)('persists %s faults and accounts for unassessed time', exercise => {
        const c = cases.find(c => c.exercise === exercise)!, h = harness(exercise)
        h.calibrate(c.ready)
        let fault = c.partial
        if (exercise === 'lunge') fault = pose({...lunge,11:[.60,.41],12:[.64,.42],23:[.46,.53],24:[.49,.54],25:[.64,.68],26:[.30,.70],27:[.62,.90],28:[.28,.90]})
        if (exercise === 'high_knee') fault = pose({...front,11:[.52,.24],12:[.72,.24],25:[.42,.46]})
        if (exercise === 'burpee') { h.run(pose(crouch,true)); fault = pose({...plank,23:[.52,.69],25:[.69,.62]},true) }
        if (exercise === 'situp') fault = pose({...floor,11:[.49,.46],27:[.73,.65]},true)
        if (exercise === 'leg_raise') fault = pose({...legs,25:[.60,.54],27:[.59,.39]},true)
        expect(h.run(fault,3).every(u => !u.correctionCode)).toBe(true)
        const outputs = h.run(fault,15)
        expect(outputs.some(u => u.technique?.alignment?.status === 'fail')).toBe(true)
        expect(outputs.some(u => u.technique?.highlight?.length)).toBe(true)
        h.run(undefined,2)
        const evidence = Object.values(h.metrics.posture.alignment)[0]!
        expect(evidence.fail_ms).toBeGreaterThan(0)
        expect(evidence.unknown_ms).toBeGreaterThan(0)
        expect(evidence.issues).toBe(1)
    })
    it('replays the expanded exercises and records an interrupted tail', () => {
        const c = cases.find(c => c.exercise === 'leg_raise')!
        const result = replayPosture({version:1,postureVersion:2,exercise:'leg_raise',variant:'standard',
            frames:Array.from({length:45},(_,i)=>({active:i>=25,frame:{landmarks:i<25?c.ready:c.target,aspect:1,timestamp:i*50}})),endedAt:2400})
        expect(result.posture.ranges.leg_raise_range?.unknown).toBe(1)
        expect(result.posture.alignment.leg_raise_extension?.unknown_ms).toBeGreaterThan(0)
    })
})
