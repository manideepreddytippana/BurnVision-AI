import type { ExerciseId, FormCue, TrackingFrame, TrackingUpdate } from './exerciseTracking'
import { FORM_CUES } from './exerciseTracking'
import { ExtendedPostureTracker } from './extendedPostureAssessment'
import { calculateAngle, type PosePoint } from './exerciseReps'
import { isPilotExercise, measureSide, pointDistance, QUALITY_PROMPTS, type AssessmentSide, type PilotExercise, type QualityReason, type SideObservation } from './poseQuality'

export const POSTURE_VERSION = 2
export type AssessmentStatus = 'pass' | 'fail' | 'unknown'
export type MovementPhase = 'setup' | 'ready' | 'descending' | 'bottom' | 'ascending' | 'hold' | 'opening' | 'closing' | 'lifting' | 'lowering' | 'peak' | 'crouch' | 'supported_plank' | 'returning'
export type RangeRule = 'squat_range' | 'pushup_range' | 'lunge_range' | 'jumping_jack_range' | 'high_knee_range' | 'burpee_range' | 'situp_range' | 'leg_raise_range' | 'bicycle_crunch_range'
export type AlignmentRule = 'pushup_alignment' | 'plank_alignment' | 'lunge_control' | 'jumping_jack_coordination' | 'high_knee_control' | 'burpee_alignment' | 'situp_support' | 'leg_raise_extension'

export const RULE_LABELS: Record<RangeRule | AlignmentRule, string> = {
    squat_range: 'Squat range', pushup_range: 'Pushup range', lunge_range: 'Lunge range',
    jumping_jack_range: 'Jumping jack range', high_knee_range: 'High knee range', burpee_range: 'Burpee sequence',
    situp_range: 'Sit-up range', leg_raise_range: 'Leg raise range', bicycle_crunch_range: 'Bicycle projected reach',
    pushup_alignment: 'Pushup hip alignment', plank_alignment: 'Plank hip alignment', lunge_control: 'Lunge torso control',
    jumping_jack_coordination: 'Jumping jack arm coordination', high_knee_control: 'High knee torso control',
    burpee_alignment: 'Burpee hip alignment', situp_support: 'Sit-up foot support', leg_raise_extension: 'Leg raise knee extension',
}

export interface RuleMeasurement {
    rule: RangeRule | AlignmentRule
    status: AssessmentStatus
    side?: AssessmentSide
    value?: number
    target: number
    unit: 'degrees' | 'ratio'
    indices: number[]
    evidenceMs: number
}

export interface TechniqueUpdate {
    phase: MovementPhase
    calibrated: boolean
    calibrationProgress: number
    reason?: QualityReason
    alignment?: RuleMeasurement
    range?: RuleMeasurement
    rangeOutcome?: { rule: RangeRule; status: AssessmentStatus }
    assessmentMs: number
    highlight?: number[]
    targetLine?: [number, number]
}

const CALIBRATION_MS = 1000
const MAX_GAP_MS = 250
const MIN_REP_MS = 300
const CUE_PERSIST_MS = 300
const RANGE_MARGIN = 5
const ALIGNMENT_ENTER = 0.08
const ALIGNMENT_CLEAR = 0.055
const CUE_DISPLAY_MS = 2300

// Signed perpendicular distance in aspect-corrected image coordinates.
// Positive means hips below the line, independent of facing direction.
export function signedHipDeviation(shoulder: PosePoint, hip: PosePoint, support: PosePoint) {
    const dx = support.x - shoulder.x
    const dy = support.y - shoulder.y
    const length = Math.hypot(dx, dy)
    if (length < 0.001 || Math.abs(dx) < length * 0.45) return undefined
    return Math.sign(dx) * (dx * (hip.y - shoulder.y) - dy * (hip.x - shoulder.x)) / (length * length)
}

interface Measurements {
    angle: number
    supported: boolean
    deviation?: number
}

function measurements(points: PosePoint[], exercise: PilotExercise, variant: string): Measurements {
    const [shoulder, hip, support, elbow, wrist] = points
    if (exercise === 'squat') {
        const angle = calculateAngle(hip, support, points[3])
        return { angle, supported: shoulder.y < hip.y && hip.y < points[3].y }
    }
    const deviation = signedHipDeviation(shoulder, hip, support)
    const angle = calculateAngle(shoulder, elbow, wrist)
    const span = pointDistance(shoulder, support)
    const horizontal = Math.abs(shoulder.x - support.x) / span
    const supported = deviation !== undefined && horizontal >= (variant === 'incline' ? 0.45 : 0.72)
        && wrist.y > shoulder.y && Math.abs(wrist.x - shoulder.x) < pointDistance(shoulder, hip) * 1.1
        && (exercise !== 'plank' || (variant === 'forearm' ? angle >= 55 && angle <= 125 : angle >= 145))
    return { angle, supported, deviation }
}

export class PostureAssessmentTracker {
    private phase: MovementPhase = 'setup'
    private baseline?: SideObservation
    private calibration?: { at: number; observation: SideObservation; angle: number }
    private filtered?: PosePoint[]
    private lastTime?: number
    private lastAngle?: number
    private frameKey?: string
    private repStart?: number
    private minimum = 180
    private bottomSince?: number
    private returnSince?: number
    private targetSince?: number
    private targetReached = false
    private clearTargetSince?: number
    private clearTargetReached = false
    private movementAt = -Infinity
    private alignmentFault?: 'raise_hips' | 'lower_hips'
    private alignmentSince?: number
    private rangeCue?: { until: number; code: FormCue; indices: number[] }
    private rangeDisplay?: { until: number; measurement: RuleMeasurement }

    constructor(readonly exercise: PilotExercise, readonly variant = 'standard') {}

    private get rangeRule(): RangeRule {
        return this.exercise === 'squat' ? 'squat_range' : 'pushup_range'
    }

    private get rangeTarget() {
        return this.exercise === 'squat' ? (this.variant === 'shallow' ? 124 : 105) : 104
    }

    private get readyAngle() { return this.exercise === 'squat' ? 153 : 155 }
    private get motionAngle() { return this.exercise === 'squat' ? 142 : 143 }

    startFromReadyPose() {
        if (this.baseline) this.phase = this.exercise === 'plank' ? 'hold' : 'ready'
    }

    private clearRep() {
        this.repStart = undefined
        this.minimum = 180
        this.bottomSince = undefined
        this.returnSince = undefined
        this.targetSince = undefined
        this.targetReached = false
        this.clearTargetSince = undefined
        this.clearTargetReached = false
        this.movementAt = -Infinity
    }

    private invalidate() {
        this.baseline = undefined
        this.calibration = undefined
        this.filtered = undefined
        this.lastAngle = undefined
        this.alignmentFault = undefined
        this.alignmentSince = undefined
        this.rangeCue = undefined
        this.rangeDisplay = undefined
        this.phase = 'setup'
        this.clearRep()
    }

    update(frame: TrackingFrame, active: boolean): TrackingUpdate {
        const { timestamp } = frame
        const elapsed = this.lastTime === undefined ? 0 : timestamp - this.lastTime
        const technique: TechniqueUpdate = {
            phase: this.phase, calibrated: !!this.baseline, calibrationProgress: this.baseline ? 1 : 0,
            assessmentMs: active && Number.isFinite(elapsed) && elapsed > 0 ? elapsed : 0,
        }
        const result: TrackingUpdate = {
            ready: false, state: 'IDLE', feedback: '', activeMs: 0, holdMs: 0,
            untrackedMs: 0, observedMs: 0, technique,
        }
        if (!Number.isFinite(timestamp) || elapsed < 0 || (this.lastTime !== undefined && elapsed === 0)) {
            technique.assessmentMs = 0
            result.feedback = QUALITY_PROMPTS.stale
            technique.reason = 'stale'
            return result
        }
        const tick = elapsed <= MAX_GAP_MS ? elapsed : 0
        this.lastTime = timestamp
        const key = [frame.width, frame.height, frame.aspect, frame.modelVersion].join(':')
        const changed = this.frameKey !== undefined && key !== this.frameKey
        this.frameKey = key

        const unavailable = (reason: QualityReason, prompt = QUALITY_PROMPTS[reason]) => {
            if (active && this.repStart !== undefined) technique.rangeOutcome = { rule: this.rangeRule, status: 'unknown' }
            this.invalidate()
            technique.phase = 'setup'
            technique.calibrated = false
            technique.calibrationProgress = 0
            technique.reason = reason
            result.feedback = result.prompt = prompt
            if (active) result.untrackedMs = elapsed
            if (this.exercise !== 'squat') technique.alignment = {
                rule: this.exercise === 'plank' ? 'plank_alignment' : 'pushup_alignment',
                status: 'unknown', target: ALIGNMENT_ENTER, unit: 'ratio', indices: [], evidenceMs: 0,
            }
            return result
        }
        if (changed || elapsed > MAX_GAP_MS) return unavailable(changed ? 'unstable' : 'stale')
        const quality = measureSide(frame, this.exercise, this.variant, this.baseline?.side ?? this.calibration?.observation.side)
        if (!quality.observation) return unavailable(quality.reason, quality.prompt)
        const observation = quality.observation
        if (this.baseline && observation.lengths.some((length, index) =>
            length < this.baseline!.lengths[index] * 0.5 || length > this.baseline!.lengths[index] * 1.7)) return unavailable('unstable')
        const anchor = this.exercise === 'squat' ? 3 : 2
        if (this.baseline && pointDistance(observation.points[anchor], this.baseline.points[anchor]) > this.baseline.torsoLength * 0.75) {
            return unavailable('unstable')
        }

        const alpha = this.filtered && tick > 0 ? 1 - Math.exp(-tick / 55) : 1
        this.filtered = observation.points.map((point, index) => {
            const previous = this.filtered?.[index]
            return previous ? { x: previous.x + alpha * (point.x - previous.x), y: previous.y + alpha * (point.y - previous.y) } : point
        })
        const measured = measurements(this.filtered, this.exercise, this.variant)
        const torsoUpright = (this.filtered[1].y - this.filtered[0].y) / pointDistance(this.filtered[0], this.filtered[1]) >= 0.75
        const startPose = measured.supported && (this.exercise === 'plank' ||
            (measured.angle >= this.readyAngle && (this.exercise !== 'squat' || torsoUpright)))
        if (!this.baseline) {
            if (active) result.untrackedMs = elapsed
            if (!startPose) {
                this.calibration = undefined
                result.feedback = result.prompt = 'Return to your starting position to calibrate.'
                technique.reason = 'setup'
                return result
            }
            const previous = this.calibration
            const stable = previous && Math.abs(measured.angle - previous.angle) <= 6
                && pointDistance(previous.observation.center, observation.center) <= observation.torsoLength * 0.12
                && previous.observation.lengths.every((length, index) => Math.abs(length - observation.lengths[index]) <= length * 0.15)
            if (!stable) this.calibration = { at: timestamp, observation, angle: measured.angle }
            const progress = (timestamp - this.calibration!.at) / CALIBRATION_MS
            technique.calibrationProgress = Math.min(1, progress)
            if (progress < 1) {
                result.feedback = result.prompt = 'Hold your starting position to calibrate.'
                return result
            }
            this.baseline = observation
            this.phase = this.exercise === 'plank' ? 'hold' : 'ready'
            technique.calibrated = true
            technique.phase = this.phase
            this.lastAngle = measured.angle
            result.ready = true
            result.feedback = 'Camera calibrated.'
            return result
        }

        if (!measured.supported) return unavailable('setup')
        if (!active) {
            result.ready = startPose
            result.feedback = startPose ? 'Camera calibrated.' : 'Return to your starting position.'
            if (!startPose) result.prompt = result.feedback
            return result
        }

        const { angle, deviation } = measured
        const previousAngle = this.lastAngle ?? angle
        this.lastAngle = angle
        if (this.exercise === 'plank') {
            this.phase = 'hold'
            result.holdMs = tick
            result.activeMs = tick
        } else {
            this.updateRep(result, technique, angle, previousAngle, observation, timestamp, tick)
        }

        if (this.exercise !== 'squat' && deviation !== undefined) {
            this.assessAlignment(result, technique, observation, deviation, timestamp, tick)
        }
        if (!result.correctionCode && this.rangeCue && timestamp < this.rangeCue.until && this.repStart === undefined) {
            result.correctionCode = this.rangeCue.code
            result.correction = FORM_CUES[this.rangeCue.code].joint
            technique.highlight = this.rangeCue.indices
            result.prompt = FORM_CUES[this.rangeCue.code].text
        }
        if (!technique.range && this.rangeDisplay && timestamp < this.rangeDisplay.until) {
            technique.range = this.rangeDisplay.measurement
        }
        technique.phase = this.phase
        result.state = this.exercise === 'plank' ? 'HOLD' : this.phase === 'ready' ? 'UP' : 'DOWN'
        result.ready = true
        result.feedback = result.prompt ?? (this.exercise === 'plank' ? 'Hold steady.' :
            result.rep ? (result.rep.complete ? 'Rep counted.' : 'Partial movement recorded.') :
                this.phase === 'ready' ? 'Ready for the next rep.' : 'Tracking movement.')
        return result
    }

    private updateRep(result: TrackingUpdate, technique: TechniqueUpdate, angle: number, previousAngle: number,
        observation: SideObservation, timestamp: number, tick: number) {
        if (this.phase === 'ready' && angle < this.motionAngle) {
            this.repStart = timestamp - tick
            this.phase = 'descending'
            this.rangeCue = undefined
            this.rangeDisplay = undefined
            this.movementAt = timestamp
        }
        if (this.repStart === undefined) return
        if (Math.abs(angle - previousAngle) >= 1) this.movementAt = timestamp
        if (timestamp - this.movementAt <= 350) result.activeMs = tick
        this.minimum = Math.min(this.minimum, angle)
        if (angle <= this.rangeTarget) {
            this.targetSince ??= timestamp
            if (timestamp - this.targetSince >= 60) this.targetReached = true
        } else this.targetSince = undefined
        if (angle <= this.rangeTarget - RANGE_MARGIN) {
            this.clearTargetSince ??= timestamp
            if (timestamp - this.clearTargetSince >= 60) this.clearTargetReached = true
        } else this.clearTargetSince = undefined
        if (angle < previousAngle - 1.5) {
            this.phase = 'descending'
            this.bottomSince = undefined
        } else if (angle > previousAngle + 1.5) {
            this.phase = 'ascending'
            this.bottomSince = undefined
        } else if (this.phase === 'descending' && angle < this.motionAngle) {
            this.bottomSince ??= timestamp
            if (timestamp - this.bottomSince >= 100) this.phase = 'bottom'
        }
        const indices = this.exercise === 'squat' ? observation.indices.slice(1) :
            [observation.indices[0], ...observation.indices.slice(3)]
        technique.range = {
            rule: this.rangeRule, status: 'unknown', side: observation.side,
            value: this.minimum, target: this.rangeTarget, unit: 'degrees', indices, evidenceMs: timestamp - this.repStart,
        }
        const torsoUpright = (this.filtered![1].y - this.filtered![0].y) / pointDistance(this.filtered![0], this.filtered![1]) >= 0.75
        if (angle < this.readyAngle || (this.exercise === 'squat' && !torsoUpright)) {
            this.returnSince = undefined
            return
        }
        this.returnSince ??= timestamp
        if (timestamp - this.returnSince < 80) return
        const duration = timestamp - this.repStart
        if (duration >= MIN_REP_MS) {
            const status = this.clearTargetReached ? 'pass' :
                this.minimum > this.rangeTarget + RANGE_MARGIN ? 'fail' : 'unknown'
            technique.rangeOutcome = { rule: this.rangeRule, status }
            technique.range.status = status
            this.rangeDisplay = { until: timestamp + CUE_DISPLAY_MS, measurement: technique.range }
            result.rep = { complete: this.targetReached, durationMs: duration }
            if (status === 'fail') {
                this.rangeCue = { until: timestamp + CUE_DISPLAY_MS, code: this.exercise === 'squat' ? 'squat_depth' : 'pushup_depth', indices }
            }
        }
        this.phase = 'ready'
        this.clearRep()
    }

    private assessAlignment(result: TrackingUpdate, technique: TechniqueUpdate, observation: SideObservation,
        deviation: number, timestamp: number, tick: number) {
        const magnitude = Math.abs(deviation)
        const direction = deviation > 0 ? 'raise_hips' : 'lower_hips'
        if (magnitude >= ALIGNMENT_ENTER) {
            if (direction !== this.alignmentFault) {
                this.alignmentFault = direction
                this.alignmentSince = timestamp
            }
        } else if (magnitude <= ALIGNMENT_CLEAR || direction !== this.alignmentFault) {
            this.alignmentFault = undefined
            this.alignmentSince = undefined
        }
        const evidenceMs = this.alignmentSince === undefined ? 0 : timestamp - this.alignmentSince
        const confirmed = this.alignmentFault && evidenceMs >= CUE_PERSIST_MS
        const status: AssessmentStatus = confirmed ? 'fail' : magnitude <= ALIGNMENT_CLEAR ? 'pass' : 'unknown'
        const indices = observation.indices.slice(0, 3)
        technique.alignment = {
            rule: this.exercise === 'plank' ? 'plank_alignment' : 'pushup_alignment',
            status, side: observation.side, value: deviation, target: ALIGNMENT_ENTER,
            unit: 'ratio', indices, evidenceMs,
        }
        if (status !== 'unknown') {
            result.alignment = status === 'pass'
            result.observedMs = tick
        }
        if (confirmed && this.alignmentFault) {
            result.correctionCode = this.alignmentFault
            result.correction = 'hip'
            technique.highlight = indices
            technique.targetLine = [indices[0], indices[2]]
            result.prompt = this.alignmentFault === 'raise_hips'
                ? 'Your hips are below the body line. Lift them into line.'
                : 'Your hips are above the body line. Lower them into line.'
        }
    }

    finishSet(timestamp: number): TrackingUpdate | undefined {
        const elapsed = this.lastTime === undefined ? 0 : Math.max(0, timestamp - this.lastTime)
        const rangeOutcome = this.repStart === undefined ? undefined : { rule: this.rangeRule, status: 'unknown' as const }
        this.clearRep()
        this.lastTime = timestamp
        if (!elapsed && !rangeOutcome) return
        return {
            ready: false, state: 'IDLE', feedback: '', activeMs: 0, holdMs: 0, observedMs: 0, untrackedMs: elapsed,
            technique: { phase: 'setup', calibrated: false, calibrationProgress: 0, assessmentMs: elapsed, rangeOutcome },
        }
    }
}

// Solo assessment remains separate from shared workout-room tracking.
export class LiveWorkoutTracker {
    private tracker: ExtendedPostureTracker | PostureAssessmentTracker

    constructor(readonly exercise: ExerciseId, readonly variant = 'standard') {
        this.tracker = isPilotExercise(exercise) ? new PostureAssessmentTracker(exercise, variant) : new ExtendedPostureTracker(exercise, variant)
    }

    startFromReadyPose() { this.tracker.startFromReadyPose() }

    update(frame: TrackingFrame, active: boolean): TrackingUpdate {
        return this.tracker.update(frame, active)
    }

    finishSet(timestamp: number) {
        return this.tracker.finishSet(timestamp)
    }
}
