import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WorkoutVoice } from './workoutVoice'

class Utterance {
    onend?: () => void
    constructor(readonly text: string) {}
}

function createCoach() {
    const speech = { speak: vi.fn<(utterance: Utterance) => void>(), cancel: vi.fn(), speaking: false, pending: false }
    return { speech, coach: new WorkoutVoice(speech as unknown as SpeechSynthesis) }
}

describe('workout voice cues', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
        vi.stubGlobal('window', globalThis)
        vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
    })

    afterEach(() => {
        vi.useRealTimers()
        vi.unstubAllGlobals()
    })

    it('repeats a cue only after the cooldown and never queues another while one is speaking', () => {
        const { speech, coach } = createCoach()
        coach.update('Lift your hips.')
        coach.update('Lift your hips.')
        expect(speech.speak).toHaveBeenCalledTimes(1)
        speech.speak.mock.calls[0][0].onend?.()
        vi.advanceTimersByTime(3999)
        coach.update('Lift your hips.')
        expect(speech.speak).toHaveBeenCalledTimes(1)
        vi.advanceTimersByTime(1)
        coach.update('Lift your hips.')
        expect(speech.speak).toHaveBeenCalledTimes(2)
    })

    it('drops the old cue immediately when it clears or changes', () => {
        const { speech, coach } = createCoach()
        coach.update('Lift your hips.')
        coach.update('Lower your hips.')
        expect(speech.cancel).toHaveBeenCalledTimes(1)
        expect(speech.speak).toHaveBeenCalledTimes(1)
        vi.advanceTimersByTime(4000)
        coach.update('Lower your hips.')
        expect(speech.speak.mock.calls[1][0].text).toBe('Lower your hips.')
        coach.update(undefined)
        expect(speech.cancel).toHaveBeenCalledTimes(2)
    })

    it('cancels an ongoing cue when fresh tracking frames stop arriving', () => {
        const { speech, coach } = createCoach()
        coach.update('Lift your hips.')
        vi.advanceTimersByTime(600)
        coach.update('Lift your hips.')
        vi.advanceTimersByTime(699)
        expect(speech.cancel).not.toHaveBeenCalled()
        vi.advanceTimersByTime(1)
        expect(speech.cancel).toHaveBeenCalledTimes(1)
    })

    it('leaves existing speech alone and stops its own preview when disabled', () => {
        const { speech, coach } = createCoach()
        speech.pending = true
        coach.update('Lift your hips.')
        coach.stop()
        expect(speech.speak).not.toHaveBeenCalled()
        expect(speech.cancel).not.toHaveBeenCalled()
        speech.pending = false
        coach.preview()
        coach.update(undefined)
        expect(speech.speak.mock.calls[0][0].text).toBe('Voice cues on.')
        expect(speech.cancel).not.toHaveBeenCalled()
        coach.stop()
        expect(speech.cancel).toHaveBeenCalledTimes(1)
    })
})
