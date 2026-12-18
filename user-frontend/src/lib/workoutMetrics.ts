import type { ExerciseId, FormCue, TrackingUpdate } from './exerciseTracking'
import { POSTURE_VERSION, type AlignmentRule, type RangeRule, type TechniqueUpdate } from './postureAssessment'

interface RepEvidence { pass: number; fail: number; unknown: number }
interface AlignmentEvidence { pass_ms: number; fail_ms: number; unknown_ms: number; issues: number }

export interface PostureSummary {
    version: number
    ranges: Partial<Record<RangeRule, RepEvidence>>
    alignment: Partial<Record<AlignmentRule, AlignmentEvidence>>
}

export interface EnergyProfile {
    version: number
    gross_met: Record<ExerciseId, number>
}

export type WorkoutDurations = Partial<Record<ExerciseId, number>>

export function activeCalories(profile: EnergyProfile, exercise: ExerciseId, weight: number, activeMs: number) {
    return (profile.gross_met[exercise] - 1) * weight * activeMs * (3.5 / 12_000_000)
}

export function durationTotal(durations: WorkoutDurations) {
    return Object.values(durations).reduce((total, ms) => total + (ms ?? 0), 0)
}

export class WorkoutMetrics {
    active: WorkoutDurations = {}
    reps: Partial<Record<ExerciseId, number>> = {}
    sides: Partial<Record<ExerciseId, { left: number; right: number }>> = {}
    untrackedMs = 0
    partialReps = 0
    formObservedMs = 0
    alignedMs = 0
    cueCounts: Partial<Record<FormCue, number>> = {}
    posture: PostureSummary = { version: POSTURE_VERSION, ranges: {}, alignment: {} }
    private lastAlignmentFault?: string
    private lastCue?: FormCue
    private recentRepDurations: number[] = []
    private lastRepAt?: number
    private recentRepGaps: number[] = []

    beginSet() {
        this.lastCue = undefined
        this.lastAlignmentFault = undefined
        this.lastRepAt = undefined
        this.recentRepDurations = []
        this.recentRepGaps = []
    }

    addRangeOutcome(outcome: TechniqueUpdate['rangeOutcome']) {
        if (!outcome) return
        const totals = this.posture.ranges[outcome.rule] ??= { pass: 0, fail: 0, unknown: 0 }
        totals[outcome.status] += 1
    }

    add(exercise: ExerciseId, update: TrackingUpdate, timestamp: number) {
        if (update.activeMs) this.active[exercise] = (this.active[exercise] ?? 0) + update.activeMs
        this.untrackedMs += update.untrackedMs
        const technique = update.technique
        if (technique) {
            this.addRangeOutcome(technique.rangeOutcome)
            if (exercise === 'pushup' || exercise === 'plank') {
                const rule = exercise === 'pushup' ? 'pushup_alignment' : 'plank_alignment'
                const totals = this.posture.alignment[rule] ??= { pass_ms: 0, fail_ms: 0, unknown_ms: 0, issues: 0 }
                const observed = Math.min(technique.assessmentMs, update.observedMs)
                if (technique.alignment?.status === 'pass') totals.pass_ms += observed
                if (technique.alignment?.status === 'fail') totals.fail_ms += observed
                totals.unknown_ms += technique.assessmentMs - observed
                const fault = technique.alignment?.status === 'fail' ? update.correctionCode : undefined
                if (fault && fault !== this.lastAlignmentFault) totals.issues += 1
                this.lastAlignmentFault = fault
            }
        }
        if (update.alignment !== undefined) {
            this.formObservedMs += update.observedMs
            if (update.alignment) this.alignedMs += update.observedMs
        }
        const cue = update.correctionCode
        if (cue && cue !== this.lastCue) this.cueCounts[cue] = (this.cueCounts[cue] ?? 0) + 1
        this.lastCue = cue
        if (!update.rep) return
        if (!update.rep.complete) {
            this.partialReps += 1
            return
        }
        this.reps[exercise] = (this.reps[exercise] ?? 0) + 1
        if (update.rep.side) {
            const sides = this.sides[exercise] ?? { left: 0, right: 0 }
            sides[update.rep.side] += 1
            this.sides[exercise] = sides
        }
        this.recentRepDurations = [...this.recentRepDurations.slice(-4), update.rep.durationMs]
        if (this.lastRepAt !== undefined && timestamp - this.lastRepAt <= 10000) {
            this.recentRepGaps = [...this.recentRepGaps.slice(-4), timestamp - this.lastRepAt]
        }
        this.lastRepAt = timestamp
    }

    get cadence() {
        if (!this.recentRepGaps.length) return 0
        const mean = this.recentRepGaps.reduce((total, time) => total + time, 0) / this.recentRepGaps.length
        return Math.min(300, Math.round(60_000 / mean))
    }

    get consistency() {
        const durations = this.recentRepDurations
        if (durations.length < 2) return 0
        const mean = durations.reduce((total, duration) => total + duration, 0) / durations.length
        const deviation = Math.sqrt(durations.reduce((total, duration) => total + (duration - mean) ** 2, 0) / durations.length)
        return Math.round(Math.max(0, 100 * (1 - deviation / mean)))
    }

    get formScore() {
        return this.formObservedMs ? Math.round(100 * this.alignedMs / this.formObservedMs) : 0
    }

    get posturePayload(): PostureSummary {
        const alignment: PostureSummary['alignment'] = {}
        for (const [rule, values] of Object.entries(this.posture.alignment)) {
            alignment[rule as AlignmentRule] = {
                pass_ms: Math.floor(values.pass_ms), fail_ms: Math.floor(values.fail_ms), unknown_ms: Math.floor(values.unknown_ms), issues: values.issues,
            }
        }
        return { ...this.posture, alignment }
    }
}
