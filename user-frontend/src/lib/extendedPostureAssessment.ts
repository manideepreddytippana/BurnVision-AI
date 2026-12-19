import { FORM_CUES, WORKOUT_EXERCISES, type ExerciseId, type FormCue, type TrackingFrame, type TrackingUpdate } from './exerciseTracking'
import { calculateAngle, type PosePoint } from './exerciseReps'
import { MAX_POSE_AGE_MS, pointDistance as distance, reliablePoint, QUALITY_PROMPTS, type AssessmentSide, type PilotExercise, type QualityReason } from './poseQuality'
import type { AlignmentRule, AssessmentStatus, MovementPhase, RangeRule, TechniqueUpdate } from './postureAssessment'

type Exercise = Exclude<ExerciseId, PilotExercise>
const ALIGNMENT_RULES: Partial<Record<Exercise, AlignmentRule>> = {
    lunge: 'lunge_control', jumping_jack: 'jumping_jack_coordination', high_knee: 'high_knee_control',
    burpee: 'burpee_alignment', situp: 'situp_support', leg_raise: 'leg_raise_extension',
}
export const alignmentRuleFor = (exercise: ExerciseId): AlignmentRule | undefined =>
    exercise === 'pushup' ? 'pushup_alignment' : exercise === 'plank' ? 'plank_alignment' : ALIGNMENT_RULES[exercise as Exercise]

interface Observation {
    points: Map<number, PosePoint>
    side: AssessmentSide
    torso: number
    center: PosePoint
    lengths: number[]
}
interface Sample {
    ready: boolean
    moving: boolean
    progress: number // 0 = starting range, 1 = selected target; a projected heuristic
    indices: number[]
    alignment?: { value: number; enter: number; clear: number; indices: number[]; cue: FormCue }
    supported?: boolean
    crouched?: boolean
}

function observe(frame: TrackingFrame, exercise: Exercise, locked?: AssessmentSide): { observation?: Observation; reason?: QualityReason } {
    if (frame.trackingIssue === 'stale' || (frame.receivedAt !== undefined &&
        (!Number.isFinite(frame.receivedAt) || frame.receivedAt - frame.timestamp > MAX_POSE_AGE_MS))) return { reason: 'stale' }
    const landmarks = frame.landmarks
    if (!landmarks?.length) return { reason: 'missing_pose' }
    if (!Number.isFinite(frame.aspect) || frame.aspect <= 0) return { reason: 'unstable' }
    const bilateral = ['lunge', 'jumping_jack', 'high_knee', 'bicycle_crunch'].includes(exercise)
    const base = exercise === 'jumping_jack' ? [11, 15, 23, 27] : exercise === 'bicycle_crunch' ? [11, 13, 23, 25] :
        exercise === 'burpee' ? [11, 13, 15, 23, 25, 27] : [11, 23, 25, 27]
    const side = locked ?? (base.reduce((sum, i) => sum + (landmarks[i + 1]?.visibility ?? 0), 0) >
        base.reduce((sum, i) => sum + (landmarks[i]?.visibility ?? 0), 0) ? 'right' : 'left')
    const indices = bilateral ? base.flatMap(i => [i, i + 1]) : base.map(i => i + (side === 'right' ? 1 : 0))
    if (!indices.every(i => reliablePoint(landmarks[i]))) return { reason: 'occluded' }
    const points = new Map(indices.map(i => [i, { x: landmarks[i].x * frame.aspect, y: landmarks[i].y }]))
    const offset = side === 'right' ? 1 : 0
    const shoulder = points.get(11 + offset)!, hip = points.get(23 + offset)!
    const torso = distance(shoulder, hip)
    if (torso < Math.max(0.075, frame.height ? 36 / frame.height : 0)) return { reason: 'too_small' }
    const spreads = [11, 23].flatMap(i => reliablePoint(landmarks[i], 0.35) && reliablePoint(landmarks[i + 1], 0.35)
        ? [Math.hypot((landmarks[i].x - landmarks[i + 1].x) * frame.aspect, landmarks[i].y - landmarks[i + 1].y) / torso] : [])
    const front = exercise === 'jumping_jack' || exercise === 'high_knee'
    if (!spreads.length || (front ? spreads[0] < 0.45 : exercise === 'bicycle_crunch'
        ? spreads[0] < 0.25 || spreads[0] > 1.2 : Math.max(...spreads) > 0.65)) return { reason: 'wrong_view' }
    const chains = exercise === 'jumping_jack' || exercise === 'high_knee' ? [[11, 23]] : exercise === 'bicycle_crunch'
        ? [[11, 23], [11, 13], [23, 25]] : [[11, 23], [23, 25], [25, 27]]
    const lengths = chains.flatMap(([a, b]) => (bilateral ? [0, 1] : [offset]).map(o => distance(points.get(a + o)!, points.get(b + o)!)))
    if (lengths.some(length => length < torso * 0.18 || length > torso * 3.5)) return { reason: 'unstable' }
    return { observation: { points, torso, side, lengths, center: { x: (shoulder.x + hip.x) / 2, y: (shoulder.y + hip.y) / 2 } } }
}

export class ExtendedPostureTracker {
    private baseline?: Observation
    private calibration?: { at: number; observation: Observation }
    private filtered?: Map<number, PosePoint>
    private previousTime?: number
    private frameKey?: string
    private phase: MovementPhase = 'setup'
    private repStart?: number
    private workingSide?: AssessmentSide
    private lastSide?: AssessmentSide
    private peak = 0
    private previousProgress = 0
    private targetAt?: number
    private clearTargetAt?: number
    private targetReached = false
    private clearTargetReached = false
    private returnAt?: number
    private movementAt = -Infinity
    private fault?: FormCue
    private faultAt?: number
    private faultConfirmed = false
    private crouched = false
    private plankReached = false
    private returnCrouched = false
    private cue?: { code: FormCue; until: number; indices: number[] }

    constructor(readonly exercise: Exercise, readonly variant = 'standard') {}
    private get rangeRule() { return `${this.exercise}_range` as RangeRule }
    startFromReadyPose() { if (this.baseline) this.phase = 'ready' }

    private resetRep() {
        this.repStart = undefined; this.workingSide = undefined; this.peak = 0
        this.targetAt = undefined; this.clearTargetAt = undefined; this.targetReached = false; this.clearTargetReached = false
        this.returnAt = undefined; this.crouched = false; this.plankReached = false; this.returnCrouched = false
    }

    private sample(observation: Observation): Sample {
        const p = (i: number) => this.filtered!.get(i)!
        const side = this.workingSide ?? observation.side
        const o = side === 'right' ? 1 : 0
        const s = p(11 + o), h = p(23 + o), k = p(25 + o), a = p(27 + o)
        const torso = observation.torso
        const vertical = (h.y - s.y) / distance(s, h)
        if (this.exercise === 'jumping_jack') {
            const width = distance(p(11), p(12))
            const spread = Math.abs(p(27).x - p(28).x) / width
            const target = this.variant === 'step' ? 1.28 : 1.48
            const arm = Math.max(p(15).y - p(11).y, p(16).y - p(12).y) / torso
            const handsDown = p(15).y > p(11).y && p(16).y > p(12).y
            return { ready: spread <= 1.05 && handsDown, moving: spread > 1.16 || !handsDown,
                progress: Math.min((spread - 1.05) / (target - 1.05), 1 - arm), indices: [27, 15, 11, 12, 16, 28],
                alignment: spread >= target ? { value: arm, enter: 0.08, clear: -0.06, indices: [15, 11, 12, 16], cue: 'raise_arms' } : undefined }
        }
        if (this.exercise === 'high_knee' || this.exercise === 'bicycle_crunch') {
            const bicycle = this.exercise === 'bicycle_crunch'
            const signals = [0, 1].map(i => bicycle ? -distance(p(14 - i), p(25 + i)) / torso : (p(23 + i).y - p(25 + i).y) / torso)
            const selected = this.workingSide ? (this.workingSide === 'left' ? 0 : 1) : signals[0] >= signals[1] ? 0 : 1
            if (!this.workingSide) observation.side = selected === 0 ? 'left' : 'right'
            const signal = signals[selected]
            const neutral = bicycle ? -1.1 : -0.42, motion = bicycle ? -0.92 : -0.32, target = bicycle ? -0.7 : -0.09
            const shift = Math.abs((p(11).x + p(12).x - p(23).x - p(24).x) / 2) / torso
            return { ready: signal <= neutral && (bicycle ? Math.abs(vertical) < 0.85 : vertical >= 0.72), moving: signal > motion && (bicycle ? Math.abs(vertical) < 0.85 : vertical >= 0.72), progress: (signal - neutral) / (target - neutral),
                indices: bicycle ? [14 - selected, 25 + selected] : [23 + selected, 25 + selected],
                alignment: !bicycle && vertical >= 0.72 && signal > motion ?
                    { value: shift, enter: 0.32, clear: 0.24, indices: [11, 23, 24, 12], cue: 'steady_torso' } : undefined }
        }
        const knee = calculateAngle(h, k, a)
        if (this.exercise === 'lunge') {
            const angles = [0, 1].map(i => calculateAngle(p(23 + i), p(25 + i), p(27 + i)))
            const selected = this.workingSide ? (this.workingSide === 'left' ? 0 : 1) : angles[0] <= angles[1] ? 0 : 1
            if (!this.workingSide) observation.side = selected === 0 ? 'left' : 'right'
            const stride = Math.abs(p(27).x - p(28).x) / torso
            const moving = stride > 0.65 && angles[selected] < 139
            // Describe change from the calibrated torso direction rather than prescribing a universal upright trunk.
            const bo = this.baseline!.side === 'right' ? 1 : 0
            const bs = this.baseline!.points.get(11 + bo)!, bh = this.baseline!.points.get(23 + bo)!
            const lean = Math.abs(Math.atan2(h.x - s.x, h.y - s.y) - Math.atan2(bh.x - bs.x, bh.y - bs.y)) * 180 / Math.PI
            return { ready: Math.min(...angles) > 148 && stride < 0.66, moving,
                progress: stride > 0.65 ? (148 - angles[selected]) / 40 : 0, indices: [23 + selected, 25 + selected, 27 + selected],
                alignment: moving ? { value: lean, enter: 37, clear: 27, indices: [11 + o, 23 + o], cue: 'lunge_chest' } : undefined }
        }
        if (this.exercise === 'burpee') {
            const w = p(15 + o), e = p(13 + o)
            const dx = a.x - s.x, dy = a.y - s.y, length = distance(s, a)
            const horizontal = Math.abs(dx) / length
            const deviation = Math.sign(dx) * (dx * (h.y - s.y) - dy * (h.x - s.x)) / (length * length)
            const supported = horizontal >= 0.72 && knee > 152 && w.y > s.y &&
                Math.abs(w.x - s.x) < torso * 0.7 && calculateAngle(s, e, w) >= 145
            return { ready: vertical >= 0.75 && knee >= 155, moving: knee < 135 || supported,
                progress: supported ? 1.2 : knee < 135 ? 0.4 : 0, indices: [11 + o, 23 + o, 27 + o], supported,
                crouched: !supported && knee < 135,
                alignment: supported ? { value: Math.abs(deviation), enter: 0.08, clear: 0.055,
                    indices: [11 + o, 23 + o, 27 + o], cue: deviation > 0 ? 'raise_hips' : 'lower_hips' } : undefined }
        }
        const situp = this.exercise === 'situp'
        const angle = calculateAngle(s, h, situp ? k : a)
        const neutral = situp ? 128 : 147, motion = situp ? 116 : 132, target = situp ? 91 : 104
        const moving = angle < motion
        const start = this.baseline!.points
        const lift = ((start.get(27 + o)!.y - a.y) - (start.get(23 + o)!.y - h.y)) / torso
        return { ready: angle >= neutral && (situp ? knee < 150 : Math.abs(vertical) < 0.6), moving,
            progress: (neutral - angle) / (neutral - target), indices: [11 + o, 23 + o, (situp ? 25 : 27) + o],
            alignment: moving ? situp ? { value: lift, enter: 0.16, clear: 0.10, indices: [25 + o, 27 + o], cue: 'situp_feet' }
                : { value: 180 - knee, enter: 35, clear: 27, indices: [23 + o, 25 + o, 27 + o], cue: 'straighten_legs' } : undefined }
    }

    update(frame: TrackingFrame, active: boolean): TrackingUpdate {
        const time = frame.timestamp
        const elapsed = this.previousTime === undefined ? 0 : time - this.previousTime
        const technique: TechniqueUpdate = { phase: this.phase, calibrated: !!this.baseline, calibrationProgress: this.baseline ? 1 : 0,
            assessmentMs: active && Number.isFinite(elapsed) && elapsed > 0 ? elapsed : 0 }
        const result: TrackingUpdate = { ready: false, state: 'IDLE', feedback: '', activeMs: 0, holdMs: 0, untrackedMs: 0, observedMs: 0, technique }
        const rule = alignmentRuleFor(this.exercise)
        if (rule) technique.alignment = { rule, status: 'unknown', target: 0, unit: 'ratio', indices: [], evidenceMs: 0 }
        const unavailable = (reason: QualityReason) => {
            if (active && this.repStart !== undefined) technique.rangeOutcome = { rule: this.rangeRule, status: 'unknown' }
            this.baseline = undefined; this.calibration = undefined; this.filtered = undefined
            this.resetRep(); this.phase = 'setup'; this.fault = undefined; this.faultAt = undefined; this.faultConfirmed = false
            this.cue = undefined; this.lastSide = undefined
            technique.phase = 'setup'; technique.calibrated = false; technique.calibrationProgress = 0; technique.reason = reason
            result.feedback = result.prompt = reason === 'wrong_view' ? WORKOUT_EXERCISES[this.exercise].view : QUALITY_PROMPTS[reason]
            result.untrackedMs = active ? technique.assessmentMs : 0
            return result
        }
        if (!Number.isFinite(time) || elapsed < 0 || (this.previousTime !== undefined && elapsed === 0)) {
            technique.assessmentMs = 0
            return unavailable('stale')
        }
        this.previousTime = time
        const key = [frame.width, frame.height, frame.aspect, frame.modelVersion].join(':')
        const changed = this.frameKey !== undefined && key !== this.frameKey
        this.frameKey = key
        if (changed || elapsed > MAX_POSE_AGE_MS) return unavailable(changed ? 'unstable' : 'stale')
        const quality = observe(frame, this.exercise, this.baseline?.side ?? this.calibration?.observation.side)
        if (!quality.observation) return unavailable(quality.reason!)
        const observation = quality.observation
        if (this.baseline && observation.lengths.some((length, i) => length < this.baseline!.lengths[i] * 0.4 || length > this.baseline!.lengths[i] * 1.8)) return unavailable('unstable')
        const alpha = 1 - Math.exp(-elapsed / 55)
        this.filtered = new Map([...observation.points].map(([i, point]) => {
            const prev = this.filtered?.get(i)
            return [i, prev ? { x: prev.x + alpha * (point.x - prev.x), y: prev.y + alpha * (point.y - prev.y) } : point]
        }))
        // sample() needs a starting support reference during calibration as well.
        const baseline = this.baseline
        this.baseline ??= observation
        const sample = this.sample(observation)
        this.baseline = baseline
        if (!this.baseline) {
            result.untrackedMs = active ? elapsed : 0
            if (!sample.ready) { this.calibration = undefined; technique.reason = 'setup'; result.feedback = result.prompt = 'Return to your starting position to calibrate.'; return result }
            const previous = this.calibration
            const stable = previous && distance(previous.observation.center, observation.center) < observation.torso * 0.12 &&
                observation.lengths.every((length, i) => Math.abs(length - previous.observation.lengths[i]) < length * 0.15)
            if (!stable) this.calibration = { at: time, observation }
            technique.calibrationProgress = Math.min(1, (time - this.calibration!.at) / 1000)
            if (technique.calibrationProgress < 1) { result.feedback = result.prompt = 'Hold your starting position to calibrate.'; return result }
            this.baseline = observation; this.phase = 'ready'; technique.calibrated = true; technique.phase = 'ready'
            result.ready = true; result.feedback = 'Camera calibrated.'
            return result
        }
        if (!active) { result.ready = sample.ready; result.feedback = sample.ready ? 'Camera calibrated.' : 'Return to your starting position.'; return result }
        const direction = sample.progress - this.previousProgress
        this.previousProgress = sample.progress
        if (this.phase === 'ready' && sample.moving) {
            this.repStart = time - elapsed; this.workingSide = observation.side; this.cue = undefined
            this.phase = this.exercise === 'lunge' ? 'descending' : this.exercise === 'jumping_jack' ? 'opening' : this.exercise === 'burpee' ? 'crouch' : 'lifting'
            this.movementAt = time
        }
        if (this.repStart !== undefined) {
            if (Math.abs(direction) > 0.02) this.movementAt = time
            if (time - this.movementAt <= 350) result.activeMs = elapsed
            this.peak = Math.max(this.peak, sample.progress)
            if (this.exercise === 'burpee') {
                this.crouched ||= !!sample.crouched
                if (sample.supported && this.crouched) {
                    this.targetAt ??= time
                    if (time - this.targetAt >= 100) this.plankReached = true
                } else this.targetAt = undefined
                if (this.plankReached && sample.crouched) this.returnCrouched = true
                this.phase = sample.supported ? 'supported_plank' : this.plankReached ? 'returning' : 'crouch'
                this.targetReached = this.clearTargetReached = this.plankReached
            } else {
                if (sample.progress >= 1) { this.targetAt ??= time; if (time - this.targetAt >= 60) this.targetReached = true }
                else this.targetAt = undefined
                if (sample.progress >= 1.08) { this.clearTargetAt ??= time; if (time - this.clearTargetAt >= 60) this.clearTargetReached = true }
                else this.clearTargetAt = undefined
                if (direction < -0.025) this.phase = this.exercise === 'lunge' ? 'ascending' : this.exercise === 'jumping_jack' ? 'closing' : 'lowering'
                else if (direction > 0.025) this.phase = this.exercise === 'lunge' ? 'descending' : this.exercise === 'jumping_jack' ? 'opening' : 'lifting'
                else if (sample.progress > 0.4) this.phase = this.exercise === 'lunge' ? 'bottom' : 'peak'
            }
            technique.range = { rule: this.rangeRule, status: 'unknown', side: this.workingSide, value: this.peak, target: 1, unit: 'ratio', indices: sample.indices, evidenceMs: time - this.repStart }
            if (sample.ready) {
                this.returnAt ??= time
                if (time - this.returnAt >= 80) {
                    const durationMs = time - this.repStart
                    if (durationMs >= 300) {
                        const alternating = this.exercise === 'high_knee' || this.exercise === 'bicycle_crunch'
                        const repeatedSide = alternating && this.workingSide === this.lastSide
                        const missedReturn = this.exercise === 'burpee' && this.plankReached && !this.returnCrouched
                        const status: AssessmentStatus = repeatedSide || missedReturn ? 'unknown' : this.clearTargetReached ? 'pass' : this.peak < 0.92 || this.exercise === 'burpee' && !this.plankReached ? 'fail' : 'unknown'
                        result.rep = { complete: this.targetReached && !repeatedSide && !missedReturn, durationMs, side: alternating || this.exercise === 'lunge' ? this.workingSide : undefined }
                        if (result.rep.complete) this.lastSide = this.workingSide
                        technique.rangeOutcome = { rule: this.rangeRule, status }; technique.range.status = status
                        const code: FormCue = repeatedSide ? 'alternate_sides' : `${this.exercise}_range` as FormCue
                        if (repeatedSide || status === 'fail') this.cue = { code, until: time + 2300, indices: sample.indices }
                    }
                    this.resetRep(); this.phase = 'ready'
                }
            } else this.returnAt = undefined
        }
        const alignment = sample.alignment
        if (alignment && rule && this.repStart !== undefined) {
            if (alignment.value >= alignment.enter) {
                if (this.fault !== alignment.cue) { this.fault = alignment.cue; this.faultAt = time; this.faultConfirmed = false }
            } else if (alignment.value <= alignment.clear) { this.fault = undefined; this.faultAt = undefined; this.faultConfirmed = false }
            const evidenceMs = this.faultAt === undefined ? 0 : time - this.faultAt
            if (this.fault && evidenceMs >= 300) this.faultConfirmed = true
            const status: AssessmentStatus = this.faultConfirmed ? 'fail' : alignment.value <= alignment.clear ? 'pass' : 'unknown'
            technique.alignment = { rule, status, side: this.workingSide ?? observation.side, value: alignment.value, target: alignment.enter,
                unit: this.exercise === 'leg_raise' || this.exercise === 'lunge' ? 'degrees' : 'ratio', indices: alignment.indices, evidenceMs }
            if (status !== 'unknown') { result.alignment = status === 'pass'; result.observedMs = elapsed }
            if (status === 'fail' && this.fault) {
                result.correctionCode = this.fault; technique.highlight = alignment.indices
                if (this.exercise === 'burpee') technique.targetLine = [alignment.indices[0], alignment.indices[2]]
            }
        } else { this.fault = undefined; this.faultAt = undefined; this.faultConfirmed = false }
        if (!result.correctionCode && this.cue && time < this.cue.until) { result.correctionCode = this.cue.code; technique.highlight = this.cue.indices }
        if (result.correctionCode) { result.correction = FORM_CUES[result.correctionCode].joint; result.prompt = FORM_CUES[result.correctionCode].text }
        technique.phase = this.phase
        result.ready = true; result.state = this.phase === 'ready' ? 'UP' : 'DOWN'
        result.feedback = result.prompt ?? (result.rep ? result.rep.complete ? 'Rep counted.' : 'Partial or uncertain movement recorded.' : this.phase === 'ready' ? 'Ready for the next rep.' : 'Tracking movement.')
        return result
    }

    finishSet(timestamp: number): TrackingUpdate | undefined {
        const elapsed = this.previousTime === undefined ? 0 : Math.max(0, timestamp - this.previousTime)
        const rangeOutcome = this.repStart === undefined ? undefined : { rule: this.rangeRule, status: 'unknown' as const }
        this.resetRep(); this.previousTime = timestamp
        if (!elapsed && !rangeOutcome) return
        return { ready: false, state: 'IDLE', feedback: '', activeMs: 0, holdMs: 0, observedMs: 0, untrackedMs: elapsed,
            technique: { phase: 'setup', calibrated: false, calibrationProgress: 0, assessmentMs: elapsed, rangeOutcome } }
    }
}
