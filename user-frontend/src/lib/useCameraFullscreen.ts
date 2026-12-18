import { useEffect, useRef, useState } from 'react'

type FullscreenMode = 'native' | 'page' | null

export function useCameraFullscreen(enabled = true) {
    const stage = useRef<HTMLDivElement>(null)
    const fullscreenButton = useRef<HTMLButtonElement>(null)
    const [mode, setMode] = useState<FullscreenMode>(null)

    useEffect(() => {
        const element = stage.current
        if (!enabled || !element) {
            setMode(null)
            return
        }
        const sync = () => {
            setMode((previous) => document.fullscreenElement === element ? 'native' : previous === 'native' ? null : previous)
        }
        document.addEventListener('fullscreenchange', sync)
        return () => {
            document.removeEventListener('fullscreenchange', sync)
            if (document.fullscreenElement === element) void document.exitFullscreen().catch(() => {})
        }
    }, [enabled])

    useEffect(() => {
        if (!enabled || mode !== 'page') return
        const overflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        fullscreenButton.current?.focus({ preventScroll: true })
        const handleKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setMode(null)
            else if (event.key !== 'Tab') return
            event.preventDefault()
            event.stopPropagation()
        }
        document.addEventListener('keydown', handleKey, true)
        return () => {
            document.body.style.overflow = overflow
            document.removeEventListener('keydown', handleKey, true)
        }
    }, [enabled, mode])

    async function toggleFullscreen() {
        const element = stage.current
        if (!enabled || !element) return
        if (document.fullscreenElement === element) {
            await document.exitFullscreen().catch(() => {})
            return
        }
        if (mode === 'page') {
            setMode(null)
            return
        }
        if (document.fullscreenEnabled && element.requestFullscreen) {
            try {
                await element.requestFullscreen()
                return
            } catch {
                // Keep the camera and overlays together when element fullscreen is unavailable.
            }
        }
        const button = fullscreenButton.current
        if (stage.current === element && button && !button.disabled) setMode('page')
    }

    return { stage, fullscreenButton, mode: enabled ? mode : null, toggleFullscreen }
}
