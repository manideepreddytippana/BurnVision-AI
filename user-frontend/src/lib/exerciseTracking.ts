import { calculateAngle, type PosePoint } from './exerciseReps'
import type { PoseLandmark } from './roomPosePacket'

export const WORKOUT_EXERCISES = {
    squat: { label: 'Squats', cameraCue: 'Stand sideways in view', view: 'Turn sideways with your shoulders, hips, knees, and feet in view.', demo: 'Stand tall, lower to your selected depth, then return to standing.', variants: { standard: 'Bodyweight', shallow: 'Reduced range' } },
    pushup: { label: 'Pushups', cameraCue: 'Line up sideways in view', view: 'Turn sideways with your shoulders, hands, hips, and legs in view.', demo: 'Lower with your body in one line, then press back up.', variants: { standard: 'Standard', knee: 'Knee push-up', incline: 'Incline push-up' } },
    lunge: { label: 'Lunges', cameraCue: 'Stand sideways in view', view: 'Turn sideways and leave room in the frame for both feet.', demo: 'Step into a split stance, lower, then step back together.', variants: { standard: 'Step lunge' } },
    jumping_jack: { label: 'Jumping Jacks', cameraCue: 'Face the camera', view: 'Face the camera and leave space above your hands and beside your feet.', demo: 'Open your feet and raise your arms, then return to the starting position.', variants: { standard: 'Jumping jack', step: 'Step jack' } },
    high_knee: { label: 'High Knees', cameraCue: 'Face the camera', view: 'Face the camera with both knees and feet visible.', demo: 'Lift and lower one knee, then switch sides.', variants: { standard: 'High knees' } },
    burpee: { label: 'Burpees', cameraCue: 'Stand sideways in view', view: 'Turn sideways and keep the whole floor-to-standing movement visible.', demo: 'Crouch, extend into a supported plank, then return to standing.', variants: { standard: 'Step-back burpee' } },
    plank: { label: 'Plank', cameraCue: 'Line up sideways in view', view: 'Place the camera low and to your side with your shoulders, hips, and ankles visible.', demo: 'Hold your shoulders, hips, and ankles in one line.', variants: { standard: 'High plank', forearm: 'Forearm plank' } },
    situp: { label: 'Sit-Ups', cameraCue: 'Line up sideways in view', view: 'Turn sideways with your shoulders, hips, knees, and feet visible.', demo: 'Lift your torso, then lower it back under control.', variants: { standard: 'Sit-up' } },
    leg_raise: { label: 'Leg Raises', cameraCue: 'Line up sideways in view', view: 'Turn sideways and leave room above your feet.', demo: 'Keep your torso still as you lift and lower your legs.', variants: { standard: 'Leg raise' } },
    bicycle_crunch: { label: 'Bicycle Crunches', cameraCue: 'Use a slight diagonal angle', view: 'Use a slight diagonal view so both elbows and knees are visible.', demo: 'Bring one shoulder toward the opposite knee, release, then switch.', variants: { standard: 'Bicycle crunch' } },
} as const

export type ExerciseId = keyof typeof WORKOUT_EXERCISES
type Side = 'left' | 'right'
const joints = {
    shoulder: [11, 12], elbow: [13, 14], wrist: [15, 16],
    hip: [23, 24], knee: [25, 26], ankle: [27, 28],
} as const
export type Joint = keyof typeof joints
export const FORM_CUES = {
    lunge_range: { text: 'Complete your selected lunge range, then return to standing.', joint: 'knee' },
    jumping_jack_range: { text: 'Open your feet and raise both hands, then return.', joint: 'wrist' },
    high_knee_range: { text: 'Lift toward your selected knee height, then lower.', joint: 'knee' },
    burpee_range: { text: 'Crouch, extend into a supported plank, then return to standing.', joint: 'hip' },
    situp_range: { text: 'Complete your selected torso lift before lowering.', joint: 'shoulder' },
    leg_raise_range: { text: 'Lift through your selected range, then lower under control.', joint: 'ankle' },
    bicycle_crunch_range: { text: 'Bring your opposite elbow and knee closer within your comfortable range.', joint: 'shoulder' },
    alternate_sides: { text: 'Switch to the other side on the next repetition.', joint: 'knee' },
    raise_hips: { text: 'Lift your hips back in line.', joint: 'hip' },
    lower_hips: { text: 'Lower your hips back in line.', joint: 'hip' },
    raise_arms: { text: 'Raise both hands above your shoulders.', joint: 'wrist' },
    steady_torso: { text: 'Center your shoulders over your hips.', joint: 'shoulder' },
    straighten_legs: { text: 'Keep your knees softly extended as you lift.', joint: 'knee' },
    squat_depth: { text: 'A little lower on your next squat.', joint: 'hip' },
    pushup_depth: { text: 'Lower a little farther on your next pushup, within your selected range.', joint: 'elbow' },
    lunge_chest: { text: 'Steady your torso as you lower and rise.', joint: 'shoulder' },
    situp_feet: { text: 'Keep your feet on the floor.', joint: 'ankle' },
    bicycle_reach: { text: 'Reach farther across next time.', joint: 'shoulder' },
} as const
export type FormCue = keyof typeof FORM_CUES
const RANGE_CUES: Partial<Record<ExerciseId, FormCue>> = { squat: 'squat_depth', bicycle_crunch: 'bicycle_reach' }
type Skeleton = (PosePoint & { visibility: number })[]
type SidePoints<K extends Joint> = Record<K, PosePoint> & { side: Side }

function visible(skeleton: Skeleton, index: number) {
    const point = skeleton[index]
    return point?.visibility >= 0.55 ? point : undefined
}

function sidePoints<K extends Joint>(skeleton: Skeleton, keys: K[], preferredSide?: Side): SidePoints<K> | undefined {
    const sides = [0, 1].map((side) => {
        const points = keys.map((key) => visible(skeleton, joints[key][side]))
        return { side, points, confidence: Math.min(...points.map((point) => point?.visibility ?? 0)) }
    })
    const best = preferredSide ? sides[preferredSide === 'left' ? 0 : 1]
        : sides[1].confidence > sides[0].confidence ? sides[1] : sides[0]
    if (!best.confidence) return
    const result = Object.fromEntries(keys.map((key, index) => [key, best.points[index]]))
    return { ...result, side: best.side === 0 ? 'left' : 'right' } as SidePoints<K>
}

function both(skeleton: Skeleton, joint: Joint) {
    const [left, right] = joints[joint]
    const a = visible(skeleton, left)
    const b = visible(skeleton, right)
    return a && b ? { left: a, right: b } : undefined
}

const distance = (a: PosePoint, b: PosePoint) => Math.hypot(a.x - b.x, a.y - b.y)
const vertical = (a: PosePoint, b: PosePoint) => Math.abs(a.y - b.y) / Math.max(distance(a, b), 0.001)

function shoulderSpread(skeleton: Skeleton) {
    const shoulders = both(skeleton, 'shoulder')
    const torso = sidePoints(skeleton, ['shoulder', 'hip'])
    if (!shoulders || !torso) return undefined
    return distance(shoulders.left, shoulders.right) / Math.max(distance(torso.shoulder, torso.hip), 0.001)
}

export function hipAlignment(shoulder: PosePoint, hip: PosePoint, support: PosePoint) {
    const width = support.x - shoulder.x
    const length = distance(shoulder, support)
    if (!length || Math.abs(width) < length * 0.65) return undefined
    const hipOnLine = shoulder.y + (support.y - shoulder.y) * (hip.x - shoulder.x) / width
    return (hip.y - hipOnLine) / length
}

function hipCorrection(offset: number): FormCue | undefined {
    return offset > 0.08 ? 'raise_hips' : offset < -0.08 ? 'lower_hips' : undefined
}

interface SitupSupport {
    side: Side
    ankleY: number
    hipY: number
    torsoLength: number
}

interface Sample {
    ready: boolean
    moving: boolean
    target: boolean
    signal: number
    side?: Side
    correction?: FormCue
    alignment?: boolean
    guidance?: string
    situpSupport?: SitupSupport
    rangeView?: boolean
}

function sampleExercise(skeleton: Skeleton, exercise: ExerciseId, variant: string, side?: Side): Sample | undefined {
    if (exercise === 'pushup' || exercise === 'plank') {
        const supportJoint = variant === 'knee' ? 'knee' : 'ankle'
        const pose = sidePoints(skeleton, ['shoulder', 'elbow', 'wrist', 'hip', supportJoint], side)
        if (!pose || (shoulderSpread(skeleton) ?? 0) > 0.7) return
        const { shoulder, elbow, wrist, hip } = pose
        const support = pose[supportJoint]
        const offset = hipAlignment(shoulder, hip, support)
        if (offset === undefined || wrist.y < shoulder.y) return
        const elbowAngle = calculateAngle(shoulder, elbow, wrist)
        const alignment = Math.abs(offset) <= 0.08
        const correction = hipCorrection(offset)
        const supported = variant === 'forearm' ? elbowAngle >= 55 && elbowAngle <= 125 : elbowAngle >= 145
        if (exercise === 'plank') return { ready: supported, moving: false, target: supported && alignment, alignment: supported ? alignment : undefined, correction: supported ? correction : undefined, signal: offset }
        return { ready: elbowAngle >= 155, moving: elbowAngle < 143, target: elbowAngle <= 104, alignment, correction, signal: elbowAngle / 180, side: pose.side }
    }
    if (exercise === 'jumping_jack') {
        const shoulders = both(skeleton, 'shoulder')
        const hands = both(skeleton, 'wrist')
        const feet = both(skeleton, 'ankle')
        if (!shoulders || !hands || !feet || (shoulderSpread(skeleton) ?? 0) < 0.45) return
        const width = distance(shoulders.left, shoulders.right)
        if (width < 0.02) return
        const spread = Math.abs(feet.left.x - feet.right.x) / width
        const handsUp = hands.left.y < shoulders.left.y && hands.right.y < shoulders.right.y
        const handsDown = hands.left.y > shoulders.left.y && hands.right.y > shoulders.right.y
        const wide = spread >= (variant === 'step' ? 1.28 : 1.48)
        return {
            ready: spread <= 1.05 && handsDown,
            moving: spread > 1.16 || !handsDown,
            target: wide && handsUp,
            alignment: wide ? handsUp : undefined,
            correction: wide && !handsUp ? 'raise_arms' : undefined,
            signal: spread + ((shoulders.left.y - hands.left.y) + (shoulders.right.y - hands.right.y)) / (2 * width),
        }
    }
    if (exercise === 'high_knee' || exercise === 'bicycle_crunch') {
        const hips = both(skeleton, 'hip')
        const knees = both(skeleton, 'knee')
        const torso = sidePoints(skeleton, ['shoulder', 'hip'])
        if (!hips || !knees || !torso) return
        const length = distance(torso.shoulder, torso.hip)
        if (length < 0.03) return
        let signals: Record<Side, number>
        let centered: boolean | undefined
        let rangeView: boolean | undefined
        if (exercise === 'high_knee') {
            if (vertical(torso.shoulder, torso.hip) < 0.72 || (shoulderSpread(skeleton) ?? 0) < 0.39) return
            const shoulders = both(skeleton, 'shoulder')
            if (shoulders) centered = Math.abs((shoulders.left.x + shoulders.right.x - hips.left.x - hips.right.x) / 2) < length * 0.32
            signals = { left: (hips.left.y - knees.left.y) / length, right: (hips.right.y - knees.right.y) / length }
        } else {
            const elbows = both(skeleton, 'elbow')
            if (!elbows || vertical(torso.shoulder, torso.hip) > 0.85) return
            signals = { left: -distance(elbows.right, knees.left) / length, right: -distance(elbows.left, knees.right) / length }
            rangeView = (shoulderSpread(skeleton) ?? 0) >= 0.25
        }
        const workingSide = side ?? (signals.left > signals.right ? 'left' : 'right')
        const signal = signals[workingSide]
        const limits = exercise === 'high_knee' ? [-0.42, -0.32, -0.09] : [-1.1, -0.92, -0.7]
        const neutral = side ? signal : Math.max(signals.left, signals.right)
        return {
            ready: neutral <= limits[0], moving: signal > limits[1], target: signal >= limits[2], signal, side: workingSide,
            alignment: centered, correction: centered === false ? 'steady_torso' : undefined,
            rangeView,
        }
    }
    const leg = sidePoints(skeleton, ['shoulder', 'hip', 'knee', 'ankle'], exercise === 'lunge' ? undefined : side)
    if (!leg) return
    const { shoulder, hip, knee, ankle } = leg
    const kneeAngle = calculateAngle(hip, knee, ankle)
    const torsoLength = distance(shoulder, hip)
    if (torsoLength < 0.03) return
    const upright = shoulder.y < hip.y && vertical(shoulder, hip) >= 0.56
    if (exercise === 'burpee') {
        const wrist = visible(skeleton, joints.wrist[leg.side === 'left' ? 0 : 1])
        if (!wrist) return
        const offset = hipAlignment(shoulder, hip, ankle)
        const extended = kneeAngle > 152 && wrist.y > shoulder.y && offset !== undefined
        const plank = extended && Math.abs(offset) < 0.15
        const elbow = visible(skeleton, joints.elbow[leg.side === 'left' ? 0 : 1])
        const supported = extended && elbow && (shoulderSpread(skeleton) ?? 0) <= 0.7
            && !upright && Math.abs(wrist.x - shoulder.x) <= torsoLength * 0.7
            && calculateAngle(shoulder, elbow, wrist) >= 145
        return {
            ready: upright && kneeAngle >= 155, moving: kneeAngle < 135, target: plank,
            signal: kneeAngle / 180 + vertical(shoulder, hip),
            side: leg.side,
            guidance: plank ? 'Return to standing.' : 'Extend into a supported plank.',
            correction: supported ? hipCorrection(offset) : undefined,
        }
    }
    if (exercise === 'situp' || exercise === 'leg_raise') {
        const angle = calculateAngle(shoulder, hip, exercise === 'situp' ? knee : ankle)
        if (exercise === 'situp' && kneeAngle > 150) return
        if (exercise === 'leg_raise' && vertical(shoulder, hip) > 0.6) return
        const raising = angle < 132
        return {
            ready: angle >= (exercise === 'situp' ? 128 : 147),
            moving: angle < (exercise === 'situp' ? 116 : 132),
            target: angle <= (exercise === 'situp' ? 91 : 104),
            signal: angle / 180,
            side: leg.side,
            alignment: exercise === 'leg_raise' && raising ? kneeAngle >= 145 : undefined,
            correction: exercise === 'leg_raise' && raising && kneeAngle < 145 ? 'straighten_legs' : undefined,
            situpSupport: exercise === 'situp' && (shoulderSpread(skeleton) ?? 0) <= 0.65
                ? { side: leg.side, ankleY: ankle.y, hipY: hip.y, torsoLength } : undefined,
        }
    }
    if (exercise === 'lunge') {
        const knees = both(skeleton, 'knee')
        const ankles = both(skeleton, 'ankle')
        const hips = both(skeleton, 'hip')
        if (!knees || !ankles || !hips || (shoulderSpread(skeleton) ?? 0) > 0.75) return
        const left = calculateAngle(hips.left, knees.left, ankles.left)
        const right = calculateAngle(hips.right, knees.right, ankles.right)
        const workingSide = side ?? (left < right ? 'left' : 'right')
        const angle = workingSide === 'left' ? left : right
        const stride = Math.abs(ankles.left.x - ankles.right.x) / torsoLength
        const moving = stride > 0.65 && angle < 139
        return {
            ready: Math.min(left, right) > 148 && stride < 0.66, moving, target: stride > 0.65 && angle <= 108,
            signal: angle / 180 + stride, side: workingSide,
            correction: moving && vertical(shoulder, hip) < 0.8 ? 'lunge_chest' : undefined,
        }
    }
    if ((shoulderSpread(skeleton) ?? 0) > 0.7) return
    return {
        ready: upright && kneeAngle >= 153, moving: kneeAngle < 142 && calculateAngle(shoulder, hip, knee) < 165,
        target: kneeAngle <= (variant === 'shallow' ? 124 : 105), signal: kneeAngle / 180, side: leg.side,
    }
}

export interface TrackingFrame {
    landmarks?: PoseLandmark[]
    worldLandmarks?: PoseLandmark[]
    width?: number
    height?: number
    receivedAt?: number
    modelVersion?: string
    trackingIssue?: 'stale'
    aspect: number
    timestamp: number
}

export interface TrackingUpdate {
    ready: boolean
    state: 'UP' | 'DOWN' | 'HOLD' | 'IDLE'
    feedback: string
    prompt?: string
    correction?: Joint
    correctionCode?: FormCue
    rep?: { complete: boolean; durationMs: number; side?: Side }
    activeMs: number
    holdMs: number
    untrackedMs: number
    observedMs: number
    alignment?: boolean
    technique?: import('./postureAssessment').TechniqueUpdate
}

const MAX_SAMPLE_GAP = 250
const RESET_AFTER_MS = 550

export class ExerciseTracker {
    private phase: 'waiting' | 'ready' | 'moving' = 'waiting'
    private lastTimestamp?: number
    private lastVisible?: number
    private lastSignal?: number
    private movementAt = -Infinity
    private transitionAt?: number
    private repStart = 0
    private reached = false
    private side?: Side
    private lastSide?: Side
    private correction?: FormCue
    private correctionAt = 0
    private filtered: Skeleton = []
    private holdReadyAt?: number
    private rangePoseIntact = false
    private shortReps = 0
    private rangeCueUntil = -Infinity
    private situpSupport?: SitupSupport

    constructor(readonly exercise: ExerciseId, readonly variant = 'standard') {}

    startFromReadyPose() {
        this.phase = 'ready'
    }

    private clearCoachingMeasurements() {
        this.rangePoseIntact = false
        this.shortReps = 0
        this.rangeCueUntil = -Infinity
        this.situpSupport = undefined
    }

    private situpCorrection(sample: Sample): FormCue | undefined {
        const support = sample.situpSupport
        if (!support || (sample.ready && this.phase !== 'moving')) this.situpSupport = support
        const start = this.situpSupport
        if (!sample.moving || !support || start?.side !== support.side) return
        const lift = start.ankleY - support.ankleY
        const hipLift = start.hipY - support.hipY
        // Requiring lift relative to the hips also filters vertical camera movement.
        if (lift > start.torsoLength * 0.16 && lift - hipLift > start.torsoLength * 0.12) return 'situp_feet'
    }

    private resetMovement() {
        this.phase = 'waiting'
        this.transitionAt = undefined
        this.side = undefined
        this.lastSide = undefined
        this.reached = false
        this.correction = undefined
        this.holdReadyAt = undefined
        this.lastSignal = undefined
        this.movementAt = -Infinity
    }

    update({ landmarks, aspect, timestamp }: TrackingFrame, active: boolean): TrackingUpdate {
        const previous = this.lastTimestamp
        const elapsed = previous === undefined ? 0 : timestamp - previous
        const definition = WORKOUT_EXERCISES[this.exercise]
        const update: TrackingUpdate = {
            ready: false, state: 'IDLE', feedback: definition.view,
            activeMs: 0, holdMs: 0, untrackedMs: 0, observedMs: 0,
        }
        if (elapsed < 0 || !Number.isFinite(timestamp)) return update
        if (elapsed > RESET_AFTER_MS) {
            this.resetMovement()
            this.filtered = []
        }
        if (elapsed > MAX_SAMPLE_GAP) {
            this.clearCoachingMeasurements()
            this.correction = undefined
        }
        this.lastTimestamp = timestamp
        const tick = elapsed <= MAX_SAMPLE_GAP ? elapsed : 0
        this.filtered = (landmarks ?? []).map((point, index) => {
            const visibility = Number.isFinite(point.x) && Number.isFinite(point.y)
                && point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1 ? point.visibility ?? 0 : 0
            const previousPoint = this.filtered[index]
            const alpha = tick && previousPoint?.visibility >= 0.55 ? 1 - Math.exp(-tick / 38) : 1
            const x = point.x * aspect
            return { x: alpha === 1 ? x : previousPoint.x + alpha * (x - previousPoint.x), y: alpha === 1 ? point.y : previousPoint.y + alpha * (point.y - previousPoint.y), visibility }
        })
        const sample = sampleExercise(this.filtered, this.exercise, this.variant, this.side)
        if (!sample) {
            if (this.lastVisible === undefined || timestamp - this.lastVisible >= RESET_AFTER_MS) this.resetMovement()
            this.clearCoachingMeasurements()
            this.transitionAt = undefined
            this.holdReadyAt = undefined
            this.correction = undefined
            if (active) update.untrackedMs = elapsed
            update.prompt = active ? 'Move fully into view' : definition.cameraCue
            return update
        }
        const consecutive = this.lastVisible === previous ? tick : 0
        this.lastVisible = timestamp
        if (active && (!tick || !consecutive)) update.untrackedMs = elapsed
        if (this.lastSignal !== undefined && Math.abs(sample.signal - this.lastSignal) >= 0.012) this.movementAt = timestamp
        this.lastSignal = sample.signal

        const correction = this.exercise === 'situp' ? this.situpCorrection(sample) : sample.correction
        if (!active) {
            update.ready = sample.ready && (this.exercise !== 'plank' || sample.target)
            const cue = correction ? FORM_CUES[correction] : undefined
            update.feedback = update.ready ? 'Camera ready.' : cue?.text ?? 'Move into the starting position.'
            if (!update.ready) update.prompt = update.feedback
            return update
        }
        const assessAlignment = this.exercise === 'plank' || this.phase === 'moving' || sample.moving
        if (assessAlignment && correction) {
            if (this.correction !== correction) this.correctionAt = timestamp
            this.correction = correction
        } else {
            this.correction = undefined
        }
        const cueId = this.correction && timestamp - this.correctionAt >= 220 ? this.correction : undefined
        const cue = cueId ? FORM_CUES[cueId] : undefined
        update.correctionCode = cueId

        if (this.exercise === 'plank') {
            this.holdReadyAt = sample.target ? (this.holdReadyAt ?? timestamp) : undefined
            update.ready = sample.target
            update.state = sample.target ? 'HOLD' : 'IDLE'
            const heldFor = this.holdReadyAt === undefined ? 0 : timestamp - this.holdReadyAt
            update.holdMs = heldFor >= 120 ? consecutive : 0
            update.activeMs = update.holdMs
            update.alignment = sample.alignment
            if (sample.alignment !== undefined) update.observedMs = consecutive
            update.feedback = cue?.text ?? (sample.target ? 'Hold steady.' : 'Set up your plank.')
            if (!sample.target) update.prompt = update.feedback
            update.correction = cue?.joint
            return update
        }

        if (sample.rangeView === false) this.clearCoachingMeasurements()
        const rangeCue = sample.rangeView === false ? undefined : RANGE_CUES[this.exercise]
        if (this.phase === 'waiting') {
            if (sample.ready) {
                this.transitionAt ??= timestamp
                if (timestamp - this.transitionAt >= 80) {
                    this.phase = 'ready'
                    this.transitionAt = undefined
                }
            } else this.transitionAt = undefined
        } else if (this.phase === 'ready' && sample.moving) {
            this.phase = 'moving'
            this.repStart = timestamp - consecutive
            this.reached = sample.target
            this.side = sample.side
            this.rangePoseIntact = Boolean(rangeCue && consecutive)
        }
        if (this.phase === 'moving') {
            this.reached ||= sample.target
            if (timestamp - this.movementAt <= 350) update.activeMs = consecutive
            update.alignment = sample.alignment
            if (sample.alignment !== undefined) update.observedMs = consecutive
            if (sample.ready) {
                const durationMs = timestamp - this.repStart
                const alternating = this.exercise === 'high_knee' || this.exercise === 'bicycle_crunch'
                if (durationMs >= 220) {
                    const complete = this.reached && (!alternating || this.side !== this.lastSide)
                    update.rep = { complete, durationMs, side: alternating || this.exercise === 'lunge' ? this.side : undefined }
                    if (complete) this.lastSide = this.side
                }
                if (rangeCue) {
                    this.shortReps = this.rangePoseIntact && update.rep && !this.reached ? this.shortReps + 1 : 0
                    if (this.shortReps >= 2) this.rangeCueUntil = timestamp + 2400
                }
                this.phase = 'ready'
                this.side = undefined
            }
        }
        update.ready = this.phase !== 'waiting'
        update.state = this.phase === 'moving' ? 'DOWN' : this.phase === 'ready' ? 'UP' : 'IDLE'
        if (rangeCue && sample.target) {
            this.rangeCueUntil = -Infinity
            this.shortReps = 0
        }
        if (rangeCue && timestamp < this.rangeCueUntil) update.correctionCode = rangeCue
        const activeCue = update.correctionCode ? FORM_CUES[update.correctionCode] : undefined
        update.prompt = activeCue?.text ?? (this.phase === 'waiting' ? 'Move into the starting position.' : this.phase === 'moving' ? sample.guidance : undefined)
        update.feedback = update.prompt ?? (update.rep ? (update.rep.complete ? 'Rep counted.' : 'Complete the selected range, then return.')
            : this.phase === 'moving' ? 'Tracking movement.' : 'Ready for the next rep.')
        update.correction = activeCue?.joint
        return update
    }
}
