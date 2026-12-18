import { useLayoutEffect } from 'react'

interface StartupPreloader {
    active: boolean
    progress: number
    claim: () => void
    setProgress: (value: number) => void
    finish: (reason?: string) => void
}

declare global {
    interface Window {
        __burnvisionPreloader?: StartupPreloader
    }
}

/** Controls the early HTML curtain; the application mounts underneath it normally. */
export function PagePreloader() {
    useLayoutEffect(() => {
        const startup = window.__burnvisionPreloader
        const overlay = document.getElementById('bv-page-preloader')
        const root = document.getElementById('root')
        if (!startup?.active || !overlay || !root) return

        root.inert = true
        startup.claim()
        const abort = new AbortController()
        const running = new Set<Animation>()
        let frame = 0
        let disposed = false

        const wait = (duration: number) =>
            new Promise<void>((resolve) => {
                const done = () => {
                    window.clearTimeout(timer)
                    abort.signal.removeEventListener('abort', done)
                    resolve()
                }
                const timer = window.setTimeout(done, Math.max(0, duration))
                abort.signal.addEventListener('abort', done, { once: true })
                if (abort.signal.aborted) done()
            })

        const animate = (
            element: Element,
            keyframes: Keyframe[],
            options: KeyframeAnimationOptions
        ) => {
            if (typeof element.animate !== 'function') return Promise.resolve()
            const animation = element.animate(keyframes, options)
            running.add(animation)
            return animation.finished.catch(() => undefined)
        }

        const settleAssets = async () => {
            const image = root.querySelector<HTMLImageElement>(
                'img[fetchpriority="high"]'
            )
            const loaded =
                document.readyState === 'complete'
                    ? Promise.resolve()
                    : new Promise<void>((resolve) => {
                          window.addEventListener('load', () => resolve(), {
                              once: true,
                              signal: abort.signal,
                          })
                          abort.signal.addEventListener(
                              'abort',
                              () => resolve(),
                              { once: true }
                          )
                      })
            const assets = Promise.allSettled([
                loaded,
                document.fonts.ready,
                image ? image.decode() : Promise.resolve(),
            ])
            // A slow font, failed photo, or stalled network cannot trap the visitor.
            await Promise.race([assets, wait(4500)])
        }

        const countFromOne = () =>
            new Promise<void>((resolve) => {
                let elapsed = 0
                let lastFrame: number | undefined
                let painted = false
                const resetFrame = () => {
                    lastFrame = undefined
                }
                document.addEventListener('visibilitychange', resetFrame, {
                    signal: abort.signal,
                })
                const tick = (now: number) => {
                    if (disposed || !startup.active) {
                        resolve()
                        return
                    }
                    // Two painted frames at 001 precede the clock. Time spent
                    // parsing bundles, waiting for fonts, or in a hidden tab
                    // must never fast-forward the first visible number.
                    if (!painted) {
                        painted = true
                        frame = requestAnimationFrame(tick)
                        return
                    }
                    if (!document.hidden && lastFrame !== undefined) {
                        elapsed += Math.min(now - lastFrame, 50)
                    }
                    lastFrame = now
                    const t = Math.min(elapsed / 3000, 1)
                    startup.setProgress(1 + 99 * t)
                    if (t < 1) frame = requestAnimationFrame(tick)
                    else {
                        document.removeEventListener(
                            'visibilitychange',
                            resetFrame
                        )
                        startup.setProgress(100)
                        resolve()
                    }
                }
                frame = requestAnimationFrame(tick)
            })

        const stop = () => {
            disposed = true
            abort.abort()
            cancelAnimationFrame(frame)
            running.forEach((animation) => animation.cancel())
            running.clear()
            root.inert = false
        }
        window.addEventListener('burnvision:preloader-complete', stop)

        const play = async () => {
            await settleAssets()
            if (disposed || !startup.active) return
            await countFromOne()
            await wait(140)
            if (disposed || !startup.active) return

            const options = {
                fill: 'both',
                easing: 'cubic-bezier(0.76, 0, 0.24, 1)',
            } as const
            const sequence: Promise<unknown>[] = []
            overlay
                .querySelectorAll('[data-bv-intro-chrome]')
                .forEach((element, index) => {
                    sequence.push(
                        animate(
                            element,
                            [
                                { opacity: 1, transform: 'translateY(0)' },
                                { opacity: 0, transform: 'translateY(-24px)' },
                            ],
                            {
                                duration: 260,
                                delay: index * 35,
                                fill: 'both',
                                easing: 'ease-in',
                            }
                        )
                    )
                })
            const front = overlay.querySelector('.bv-intro-panel-front')
            const back = overlay.querySelector('.bv-intro-panel-back')
            if (front)
                sequence.push(
                    animate(
                        front,
                        [
                            { transform: 'translateY(0)' },
                            { transform: 'translateY(-100%)' },
                        ],
                        { ...options, duration: 800, delay: 230 }
                    )
                )
            if (back)
                sequence.push(
                    animate(
                        back,
                        [
                            { transform: 'translateY(0)' },
                            { transform: 'translateY(-100%)' },
                        ],
                        { ...options, duration: 800, delay: 360 }
                    )
                )

            const marked = [...root.querySelectorAll('[data-preloader-reveal]')]
            const targets = marked.length ? marked : [root]
            targets.forEach((element, index) =>
                sequence.push(
                    animate(
                        element,
                        [
                            { opacity: 0, transform: 'translateY(28px)' },
                            { opacity: 1, transform: 'translateY(0)' },
                        ],
                        {
                            duration: 650,
                            delay: 530 + index * 65,
                            fill: 'both',
                            easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
                        }
                    )
                )
            )

            await Promise.allSettled(sequence)
            if (!disposed && startup.active) startup.finish('complete')
        }

        void play().catch(() => startup.finish('error'))
        return () => {
            stop()
            window.removeEventListener('burnvision:preloader-complete', stop)
        }
    }, [])

    return null
}
