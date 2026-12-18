import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import './LandingScrollbar.css'

export function LandingScrollbar({ rootRef }: { rootRef: RefObject<HTMLDivElement> }) {
    const railRef = useRef<HTMLDivElement>(null)
    const drag = useRef<{ pointer: number; offset: number } | null>(null)
    const hideTimer = useRef<number>()
    const [active, setActive] = useState(false)
    const [dragging, setDragging] = useState(false)
    const reveal = useCallback(() => {
        setActive(true)
        window.clearTimeout(hideTimer.current)
        hideTimer.current = window.setTimeout(() => setActive(false), 1000)
    }, [])
    const finishDrag = () => {
        if (!drag.current) return
        drag.current = null
        setDragging(false)
        reveal()
    }
    const [position, setPosition] = useState(0)
    const [thumbHeight, setThumbHeight] = useState(32)
    const [surface, setSurface] = useState('light')
    const [scrollable, setScrollable] = useState(false)
    const railHeight = 150

    useEffect(() => {
        const root = rootRef.current
        if (!root) return
        const html = document.documentElement
        html.classList.add('bv-custom-scroll')
        let frame = 0
        const update = () => {
            frame = 0
            const range = Math.max(0, html.scrollHeight - window.innerHeight)
            setScrollable(range > 0)
            setPosition(range ? Math.max(0, Math.min(1, window.scrollY / range)) : 0)
            setThumbHeight(Math.max(32, railHeight * window.innerHeight / Math.max(1, html.scrollHeight)))
            // Sample at the scrollbar's vertical center, not the top of the viewport.
            const midpoint = window.innerHeight / 2
            const sections = root.querySelectorAll<HTMLElement>('[data-scrollbar-surface]')
            let activeSurface = html.classList.contains('dark') ? 'dark' : 'light'
            for (const section of sections) {
                const bounds = section.getBoundingClientRect()
                if (bounds.top <= midpoint && bounds.bottom > midpoint) {
                    activeSurface = section.dataset.scrollbarSurface ?? activeSurface
                }
            }
            setSurface(activeSurface)
        }
        const schedule = () => { if (!frame) frame = requestAnimationFrame(update) }
        update()
        const onScroll = () => { reveal(); schedule() }
        window.addEventListener('scroll', onScroll, { passive: true })
        window.addEventListener('resize', schedule)
        const resize = new ResizeObserver(schedule)
        resize.observe(root)
        const theme = new MutationObserver(schedule)
        theme.observe(html, { attributes: true, attributeFilter: ['class'] })
        return () => {
            html.classList.remove('bv-custom-scroll')
            window.removeEventListener('scroll', onScroll)
            window.removeEventListener('resize', schedule)
            resize.disconnect()
            theme.disconnect()
            cancelAnimationFrame(frame)
            window.clearTimeout(hideTimer.current)
        }
    }, [rootRef, reveal])

    const move = (clientY: number, offset: number) => {
        const rail = railRef.current
        if (!rail) return
        const fraction = Math.max(0, Math.min(1, (clientY - rail.getBoundingClientRect().top - offset) / (railHeight - thumbHeight)))
        window.scrollTo({ top: fraction * (document.documentElement.scrollHeight - window.innerHeight), behavior: 'instant' })
    }

    return (
        <div
            className="bv-scrollbar"
            data-surface={surface}
            data-active={active}
            data-dragging={dragging}
            role="scrollbar"
            aria-label="Landing page scroll position"
            aria-controls="main-content"
            aria-orientation="vertical"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(position * 100)}
            tabIndex={scrollable ? 0 : -1}
            hidden={!scrollable}
            onPointerDown={(event) => {
                if (event.button !== 0 || !railRef.current) return
                event.preventDefault()
                setDragging(true)
                reveal()
                const thumb = railRef.current.firstElementChild as HTMLElement
                const offset = event.target === thumb ? event.clientY - thumb.getBoundingClientRect().top : thumbHeight / 2
                drag.current = { pointer: event.pointerId, offset }
                event.currentTarget.setPointerCapture(event.pointerId)
                move(event.clientY, offset)
            }}
            onPointerMove={(event) => { if (drag.current?.pointer === event.pointerId) move(event.clientY, drag.current.offset) }}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            onLostPointerCapture={finishDrag}
            onKeyDown={(event) => {
                const keys: Record<string, number> = { ArrowDown: 60, ArrowUp: -60, PageDown: window.innerHeight * 0.85, PageUp: -window.innerHeight * 0.85 }
                if (event.key in keys) { event.preventDefault(); window.scrollBy({ top: keys[event.key], behavior: 'instant' }) }
                else if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); window.scrollTo({ top: event.key === 'Home' ? 0 : document.documentElement.scrollHeight, behavior: 'instant' }) }
            }}
        >
            <div ref={railRef} className="bv-scrollbar-rail">
                <div className="bv-scrollbar-thumb" style={{ height: thumbHeight, transform: `translateY(${position * (railHeight - thumbHeight)}px)` }} />
            </div>
        </div>
    )
}
