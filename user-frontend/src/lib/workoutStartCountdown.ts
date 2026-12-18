const STABLE_POSE_MS = 400
const COUNTDOWN_MS = 3000
const MAX_POSE_GAP_MS = 450

export class WorkoutStartCountdown {
    private readySince?: number
    private lastReadyAt?: number
    seconds: number | null = null

    update(timestamp: number, ready: boolean) {
        if (!ready) {
            this.readySince = undefined
            this.lastReadyAt = undefined
            this.seconds = null
            return this.seconds
        }

        if (this.lastReadyAt === undefined || timestamp - this.lastReadyAt > MAX_POSE_GAP_MS) {
            this.readySince = timestamp
        }
        this.lastReadyAt = timestamp
        const stableFor = timestamp - (this.readySince ?? timestamp)
        this.seconds = stableFor < STABLE_POSE_MS ? null
            : Math.max(0, Math.ceil((STABLE_POSE_MS + COUNTDOWN_MS - stableFor) / 1000))
        return this.seconds
    }
}
