import type { TrackingFrame } from './exerciseTracking'
import type { PoseLandmark } from './roomPosePacket'
import type { PosePoint } from './exerciseReps'

export type PilotExercise = 'squat' | 'pushup' | 'plank'
export type AssessmentSide = 'left' | 'right'
export type QualityReason = 'missing_pose' | 'occluded' | 'too_small' | 'wrong_view' | 'stale' | 'unstable' | 'setup'

export const QUALITY_PROMPTS: Record<QualityReason, string> = {
    missing_pose: 'Step into the camera view.',
    occluded: 'Keep your shoulder, hip and working joints fully in view.',
    too_small: 'Move closer while keeping your full movement in frame.',
    wrong_view: 'Turn sideways, with a slight angle so both hips or shoulders are visible.',
    stale: 'Camera tracking is delayed. Hold still while it catches up.',
    unstable: 'Camera position changed. Return to your starting position.',
    setup: 'Move into your starting position.',
}

export const MAX_POSE_AGE_MS = 250
const REQUIRED_VISIBILITY = 0.7
const VIEW_VISIBILITY = 0.35

export const pointDistance = (a: PosePoint, b: PosePoint) => Math.hypot(a.x - b.x, a.y - b.y)

export function reliablePoint(point: PoseLandmark | undefined, visibility = REQUIRED_VISIBILITY): point is PoseLandmark {
    return !!point && Number.isFinite(point.x) && Number.isFinite(point.y)
        && point.x >= 0.015 && point.x <= 0.985 && point.y >= 0.015 && point.y <= 0.985
        && (point.visibility ?? 0) >= visibility && (point.presence === undefined || point.presence >= 0.65)
}

export interface SideObservation {
    side: AssessmentSide
    indices: number[]
    points: PosePoint[]
    lengths: number[]
    torsoLength: number
    center: PosePoint
}

export function isPilotExercise(exercise: string): exercise is PilotExercise {
    return exercise === 'squat' || exercise === 'pushup' || exercise === 'plank'
}

export function measureSide(frame: TrackingFrame, exercise: PilotExercise, variant: string, preferred?: AssessmentSide):
    { observation: SideObservation; reason?: never } | { observation?: never; reason: QualityReason; prompt?: string } {
    if (frame.trackingIssue === 'stale' || (frame.receivedAt !== undefined && frame.receivedAt - frame.timestamp > MAX_POSE_AGE_MS)) return { reason: 'stale' }
    const landmarks = frame.landmarks
    if (!landmarks?.length) return { reason: 'missing_pose' }
    if (!Number.isFinite(frame.aspect) || frame.aspect <= 0) return { reason: 'unstable' }
    const point = (index: number): PosePoint => ({ x: landmarks[index].x * frame.aspect, y: landmarks[index].y })
    const base = exercise === 'squat' ? [11, 23, 25, 27] : [11, 23, variant === 'knee' ? 25 : 27, 13, 15]
    const candidates = ([0, 1] as const).map(offset => {
        const indices = base.map(index => index + offset)
        const valid = indices.every(index => reliablePoint(landmarks[index]))
        const confidence = valid ? Math.min(...indices.map(index => landmarks[index].visibility!)) : 0
        const visibleCount = indices.filter(index => reliablePoint(landmarks[index])).length
        return { side: offset === 0 ? 'left' as const : 'right' as const, indices, confidence, visibleCount }
    })
    const chosen = preferred ? candidates.find(candidate => candidate.side === preferred)! :
        candidates[1].confidence > candidates[0].confidence
            || (candidates[1].confidence === candidates[0].confidence && candidates[1].visibleCount > candidates[0].visibleCount)
            ? candidates[1] : candidates[0]
    if (!chosen.confidence) {
        const names = exercise === 'squat' ? ['shoulder', 'hip', 'knee', 'ankle'] :
            ['shoulder', 'hip', variant === 'knee' ? 'knee' : 'ankle', 'elbow', 'wrist']
        const missing = names.filter((_, index) => !reliablePoint(landmarks[chosen.indices[index]]))
        return { reason: 'occluded', prompt: 'Keep your ' + missing.join(', ') + ' in view.' }
    }
    const points = chosen.indices.map(point)
    const torsoLength = pointDistance(points[0], points[1])
    const minTorso = Math.max(0.075, frame.height ? 36 / frame.height : 0)
    if (torsoLength < minTorso) return { reason: 'too_small' }
    // The opposite shoulder/hip may be partially occluded. At least one
    // bilateral pair must be visible enough to evaluate the projected view.
    const spreads = [11, 23].flatMap(index =>
        reliablePoint(landmarks[index], VIEW_VISIBILITY) && reliablePoint(landmarks[index + 1], VIEW_VISIBILITY)
            ? [pointDistance(point(index), point(index + 1)) / torsoLength] : [])
    if (!spreads.length || Math.max(...spreads) > 0.65) return { reason: 'wrong_view' }

    const lengths = exercise === 'squat'
        ? [torsoLength, pointDistance(points[1], points[2]), pointDistance(points[2], points[3])]
        : [torsoLength, pointDistance(points[1], points[2]), pointDistance(points[0], points[3]), pointDistance(points[3], points[4])]
    if (lengths.some(length => length < torsoLength * 0.18 || length > torsoLength * 3.5)) return { reason: 'unstable' }
    return { observation: {
        side: chosen.side, indices: chosen.indices, points, lengths, torsoLength,
        center: { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 },
    } }
}
