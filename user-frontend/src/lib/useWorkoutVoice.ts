import { useCallback, useEffect, useRef, useState } from 'react'
import { FORM_CUES, type FormCue } from './exerciseTracking'
import { WorkoutVoice } from './workoutVoice'

export function useWorkoutVoice(tracking: boolean, canSpeak = true) {
    const available = typeof window !== 'undefined' && 'speechSynthesis' in window
        && typeof window.SpeechSynthesisUtterance === 'function'
    const [enabled, setEnabled] = useState(false)
    const coach = useRef<WorkoutVoice>()
    const stop = useCallback(() => coach.current?.stop(), [])

    useEffect(() => {
        if (!canSpeak) stop()
        else if (!tracking) coach.current?.clearCorrection()
    }, [canSpeak, stop, tracking])

    useEffect(() => stop, [stop])

    function setVoiceEnabled(next: boolean) {
        if (next && !available) return
        setEnabled(next)
        if (next && canSpeak) {
            coach.current ??= new WorkoutVoice(window.speechSynthesis)
            coach.current.preview()
        } else stop()
    }

    function update(cue?: FormCue) {
        if (!enabled || !available || !canSpeak || !tracking) return
        coach.current ??= new WorkoutVoice(window.speechSynthesis)
        coach.current.update(cue ? FORM_CUES[cue].text : undefined)
    }

    return { available, enabled, setVoiceEnabled, update, stop }
}
