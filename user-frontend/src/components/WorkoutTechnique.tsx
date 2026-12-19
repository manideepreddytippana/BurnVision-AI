import { RULE_LABELS, type RangeRule, type AlignmentRule, type TechniqueUpdate } from '../lib/postureAssessment'
import type { WorkoutMetrics } from '../lib/workoutMetrics'

const phaseLabels = {
    setup: 'Starting position', ready: 'Ready', descending: 'Lowering',
    bottom: 'Bottom position', ascending: 'Rising', hold: 'Holding',
    opening: 'Opening', closing: 'Closing', lifting: 'Lifting', lowering: 'Lowering', peak: 'Peak position',
    crouch: 'Crouching', supported_plank: 'Supported plank', returning: 'Returning to standing',
}

export function WorkoutTechnique({ technique }: { technique: TechniqueUpdate }) {
    const alignment = technique.alignment
    const range = technique.range
    return (
        <div className="space-y-2 border-t border-border pt-3 text-sm">
            <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">Technique tracking</span>
                <span className={technique.calibrated ? 'text-primary' : 'text-muted-foreground'}>
                    {technique.calibrated ? phaseLabels[technique.phase] : technique.reason ? 'View needed' : 'Calibrating'}
                </span>
            </div>
            {!technique.calibrated && !technique.reason && (
                <div role="progressbar" aria-label="Camera calibration" aria-valuemin={0} aria-valuemax={100}
                    aria-valuenow={Math.round(technique.calibrationProgress * 100)} className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: technique.calibrationProgress * 100 + '%' }} />
                </div>
            )}
            {alignment && (
                <div className="flex items-start justify-between gap-2">
                    <span>{RULE_LABELS[alignment.rule]}</span>
                    <span className={alignment.status === 'pass' ? 'font-medium text-primary' : alignment.status === 'fail' ? 'font-medium text-amber-600 dark:text-amber-300' : 'text-muted-foreground'}>
                        {alignment.status === 'pass' ? 'Within target' : alignment.status === 'fail' ? 'Correction needed' : 'Unassessed'}
                    </span>
                </div>
            )}
            {range?.value !== undefined && (
                <div>
                    <div className="flex justify-between gap-2">
                        <span>{RULE_LABELS[range.rule]}</span>
                        <span className="font-medium tabular-nums">{range.unit === 'degrees' ? `~${Math.round(range.value)}\u00b0` : `${Math.round(Math.max(0, Math.min(1, range.value)) * 100)}%`}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{range.unit === 'degrees' ? `Selected range target <= ${range.target} degrees` : 'Projected movement toward selected target'} - camera estimate</p>
                </div>
            )}
        </div>
    )
}

export function WorkoutTechniqueSummary({ metrics }: { metrics: WorkoutMetrics }) {
    const ranges = Object.entries(metrics.posture.ranges)
    const alignment = Object.entries(metrics.posture.alignment)
    if (!ranges.length && !alignment.length) return null
    return (
        <div className="space-y-3 border-t border-border pt-3 text-sm">
            <p className="font-semibold">Technique summary</p>
            {ranges.map(([rule, values]) => {
                const assessed = values.pass + values.fail
                return (
                    <div key={rule} className="space-y-1">
                        <p className="font-medium">{RULE_LABELS[rule as RangeRule]}</p>
                        <p>{assessed ? values.pass + ' of ' + assessed + ' assessed attempts reached the target band' : 'No conclusive range assessments'}</p>
                        {values.unknown > 0 && <p className="text-muted-foreground">{values.unknown} uncertain or interrupted attempts</p>}
                    </div>
                )
            })}
            {alignment.map(([rule, values]) => {
                const assessed = values.pass_ms + values.fail_ms
                const total = assessed + values.unknown_ms
                const issueCount = values.issues
                return (
                    <div key={rule} className="space-y-1">
                        <p className="font-medium">{RULE_LABELS[rule as AlignmentRule]}</p>
                        <p>{assessed ? 'Within target for ' + Math.round(100 * values.pass_ms / assessed) + '% of assessed time' : 'Unassessed'}</p>
                        <p className="text-muted-foreground">{total ? Math.round(100 * assessed / total) : 0}% set-time coverage · {issueCount} correction {issueCount === 1 ? 'event' : 'events'}</p>
                    </div>
                )
            })}
        </div>
    )
}
