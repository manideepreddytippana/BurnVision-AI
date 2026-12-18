const CUE_COOLDOWN_MS = 4000
const MAX_SILENCE_MS = 700

export class WorkoutVoice {
    private current?: { utterance: SpeechSynthesisUtterance; correction: boolean }
    private lastCueAt = -Infinity
    private lastSpokenAt = -Infinity
    private timer?: number

    constructor(private readonly speech: SpeechSynthesis) {}

    preview() {
        this.speak('Voice cues on.', false)
    }

    update(text?: string) {
        if (this.current?.correction && this.current.utterance.text !== text) this.stop()
        if (!text) return

        const now = performance.now()
        this.lastCueAt = now
        if (now - this.lastSpokenAt < CUE_COOLDOWN_MS || !this.speak(text, true)) return
        this.lastSpokenAt = now
        if (this.current?.correction) this.watchForLostTracking()
    }

    clearCorrection() {
        if (this.current?.correction) this.stop()
    }

    stop() {
        if (!this.current) return
        this.current = undefined
        window.clearTimeout(this.timer)
        this.timer = undefined
        this.speech.cancel()
    }

    private speak(text: string, correction: boolean) {
        if (this.current || this.speech.speaking || this.speech.pending) return false
        const utterance = new SpeechSynthesisUtterance(text)
        utterance.lang = 'en'
        const finished = () => {
            if (this.current?.utterance !== utterance) return
            this.current = undefined
            window.clearTimeout(this.timer)
            this.timer = undefined
        }
        utterance.onend = finished
        utterance.onerror = finished
        this.current = { utterance, correction }
        this.speech.speak(utterance)
        return true
    }

    private watchForLostTracking() {
        const remaining = MAX_SILENCE_MS - (performance.now() - this.lastCueAt)
        if (remaining <= 0) this.clearCorrection()
        else this.timer = window.setTimeout(() => this.watchForLostTracking(), remaining)
    }
}
