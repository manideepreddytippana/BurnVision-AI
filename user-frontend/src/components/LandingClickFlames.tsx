import { useEffect, useId, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import './LandingClickFlames.css'

interface ClickFlame {
    id: number
    x: number
    y: number
    tilt: number
}

export function LandingClickFlames({ rootRef }: { rootRef: RefObject<HTMLDivElement> }) {
    const [flames, setFlames] = useState<ClickFlame[]>([])
    const nextId = useRef(0)
    const gradientId = useId().replace(/:/g, '')

    useEffect(() => {
        const root = rootRef.current
        if (!root) return
        const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
        const clear = () => setFlames([])
        const onClick = (event: MouseEvent) => {
            if (preference.matches || event.button !== 0 || event.detail === 0) return
            if (event.target instanceof Element && event.target.closest('dialog, video')) return
            const flame = {
                id: nextId.current++,
                x: event.clientX,
                y: event.clientY,
                tilt: Math.random() * 12 - 6,
            }
            setFlames((current) => [...current.slice(-7), flame])
        }
        root.addEventListener('click', onClick, { capture: true, passive: true })
        preference.addEventListener('change', clear)
        document.addEventListener('visibilitychange', clear)
        return () => {
            root.removeEventListener('click', onClick, true)
            preference.removeEventListener('change', clear)
            document.removeEventListener('visibilitychange', clear)
        }
    }, [rootRef])

    return createPortal(
        <div className="bv-click-flames" aria-hidden="true">
            {flames.map(({ id, x, y, tilt }) => {
                const prefix = `${gradientId}-${id}`
                return (
                    <span
                        className="bv-click-flame"
                        key={id}
                        style={{ left: x, top: y, '--bv-flame-tilt': `${tilt}deg` } as CSSProperties}
                    >
                        <svg
                            viewBox="0 0 64 80"
                            fill="none"
                            onAnimationEnd={() => setFlames((current) => current.filter((flame) => flame.id !== id))}
                        >
                            <defs>
                                <linearGradient id={`${prefix}-outer`} x1="18" y1="9" x2="49" y2="73" gradientUnits="userSpaceOnUse">
                                    <stop stopColor="#ff4538" />
                                    <stop offset="1" stopColor="#ff913c" />
                                </linearGradient>
                                <linearGradient id={`${prefix}-middle`} x1="34" y1="24" x2="34" y2="78" gradientUnits="userSpaceOnUse">
                                    <stop stopColor="#ff9c32" />
                                    <stop offset="1" stopColor="#ffca43" />
                                </linearGradient>
                                <linearGradient id={`${prefix}-core`} x1="35" y1="43" x2="35" y2="78" gradientUnits="userSpaceOnUse">
                                    <stop stopColor="#ffd344" />
                                    <stop offset="1" stopColor="#ffe66b" />
                                </linearGradient>
                            </defs>
                            <path d="M34 2C32 18 18 19 16 34C12 30 12 25 13 21C1 34 0 48 5 60C10 73 21 78 33 78C49 78 60 67 60 51C60 31 45 14 34 2Z" fill={`url(#${prefix}-outer)`} />
                            <path d="M35 24C34 35 22 40 19 50C13 66 21 77 34 78C46 78 53 67 50 55C48 44 41 34 35 24Z" fill={`url(#${prefix}-middle)`} />
                            <path d="M34 43C31 52 22 58 24 67C25 75 30 78 36 77C45 76 48 69 45 61C43 54 38 48 34 43Z" fill={`url(#${prefix}-core)`} />
                        </svg>
                    </span>
                )
            })}
        </div>,
        document.body,
    )
}
