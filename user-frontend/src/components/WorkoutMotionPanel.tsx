import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Activity, Camera, Check, Dumbbell, Flame, Footprints, Heart, PersonStanding, ScanLine, Target, Timer, Zap } from 'lucide-react'
import './WorkoutMotionPanel.css'

const exercises = [
    { name: 'Squats', Icon: Dumbbell, x: 36, y: 42, size: 18, tone: 'paper', delay: -2 },
    { name: 'Pushups', Icon: Activity, x: 62, y: 30, size: 15, tone: 'orange', delay: -4 },
    { name: 'Lunges', Icon: Footprints, x: 64, y: 62, size: 17, tone: 'olive', delay: -1 },
    { name: 'Plank', Icon: Timer, x: 45, y: 70, size: 12, tone: 'paper', delay: -6 },
    { name: 'Burpees', Icon: Zap, x: 24, y: 61, size: 11, tone: 'orange', delay: -3 },
    { name: 'High knees', Icon: PersonStanding, x: 79, y: 46, size: 12, tone: 'paper', delay: -5 },
    { name: 'Sit-ups', Icon: Target, x: 43, y: 21, size: 12, tone: 'olive', delay: -7 },
    { name: 'Leg raises', Icon: Heart, x: 21, y: 29, size: 10, tone: 'olive', delay: -2 },
    { name: 'Jumping jacks', Icon: Flame, x: 58, y: 48, size: 10, tone: 'orange', delay: -8 },
    { name: 'Bicycle crunches', Icon: ScanLine, x: 72, y: 77, size: 9, tone: 'olive', delay: -4 },
]
const stages = ['Find your movement', 'Put your effort in focus', 'Make every rep count']

export function WorkoutMotionPanel() {
    const root = useRef<HTMLElement>(null)
    const progress = useRef<HTMLSpanElement>(null)
    const elapsed = useRef(0)
    const [stage, setStage] = useState(0)
    const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    const [visible, setVisible] = useState(false)
    const [foreground, setForeground] = useState(() => !document.hidden)
    const running = !reducedMotion && visible && foreground

    useEffect(() => {
        const element = root.current
        if (!element) return
        const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.15 })
        observer.observe(element)
        const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
        const onPreference = () => setReducedMotion(preference.matches)
        const onVisibility = () => setForeground(!document.hidden)
        preference.addEventListener('change', onPreference)
        document.addEventListener('visibilitychange', onVisibility)
        return () => { observer.disconnect(); preference.removeEventListener('change', onPreference); document.removeEventListener('visibilitychange', onVisibility) }
    }, [])

    useEffect(() => {
        if (!running) return
        let frame = 0
        let last = 0
        const tick = (now: number) => {
            if (last) elapsed.current = (elapsed.current + Math.min(now - last, 64)) % 18000
            last = now
            setStage(Math.floor(elapsed.current / 6000))
            if (progress.current) progress.current.style.transform = `scaleX(${elapsed.current % 6000 / 6000})`
            frame = requestAnimationFrame(tick)
        }
        frame = requestAnimationFrame(tick)
        return () => cancelAnimationFrame(frame)
    }, [running])

    return (
        <figure ref={root} className="bv-motion-panel" data-running={running} data-stage={stage} aria-labelledby="bv-motion-caption">
            <div className="bv-motion-topline"><span><Activity size={13} /> BURNVISION / IN MOTION</span><span>ILLUSTRATIVE</span></div>
            <div className="bv-motion-art" aria-hidden="true">
                <div className={`bv-motion-scene bv-motion-universe${stage === 0 ? ' is-active' : ''}`}>
                    <div className="bv-motion-halo" />
                    {exercises.map(({ name, Icon, x, y, size, tone, delay }) => (
                        <div key={name} className={`bv-exercise-orb bv-orb-${tone}`} style={{ left: `${x}%`, top: `${y}%`, width: `${size}%`, '--float-delay': `${delay}s` } as CSSProperties}>
                            <Icon strokeWidth={1.7} />{size >= 15 && <span>{name}</span>}
                        </div>
                    ))}
                </div>
                <div className={`bv-motion-scene bv-motion-engine${stage === 1 ? ' is-active' : ''}`}>
                    <div className="bv-engine-ring bv-engine-ring-outer" /><div className="bv-engine-ring" />
                    <svg className="bv-motion-connectors" viewBox="0 0 600 420"><path d="M300 210 L170 100 M300 210 L430 100 M300 210 L170 320 M300 210 L430 320" /></svg>
                    <div className="bv-motion-core"><Activity /><span>BurnVision</span></div>
                    {[{Icon: Camera, name:'Camera', x:28, y:24},{Icon:Target,name:'Form',x:72,y:24},{Icon:Timer,name:'Active time',x:28,y:76},{Icon:Flame,name:'Effort',x:72,y:76}].map(({Icon,name,x,y}) => <div key={name} className="bv-engine-node" style={{left:`${x}%`,top:`${y}%`}}><Icon /><span>{name}</span></div>)}
                    <div className="bv-motion-cue"><Check size={13} /> Movement in view. Feedback in focus.</div>
                </div>
                <div className={`bv-motion-scene bv-motion-results${stage === 2 ? ' is-active' : ''}`}>
                    <div className="bv-sample-session">
                        <div className="bv-session-heading"><span className="bv-session-check"><Check /></span><div><small>SAMPLE SESSION</small><strong>Effort, accounted for.</strong></div></div>
                        <div className="bv-session-metrics"><div><strong>12</strong><span>Reps</span></div><div><strong>02:30</strong><span>Active time</span></div><div><strong>18</strong><span>kcal / est.</span></div></div>
                        <div className="bv-session-chart">{[28,45,35,60,49,78,65,89,72,100,83,95].map((height,i)=><span key={i} style={{height:`${height}%`,'--bar-delay':`${i*70}ms`} as CSSProperties} />)}</div>
                        <div className="bv-session-note"><span><span className="bv-session-dot" /> YOUR NEXT REP STARTS HERE</span><Activity size={17} /></div>
                    </div>
                </div>
            </div>
            <figcaption id="bv-motion-caption" className="bv-motion-bottom">
                <div className="bv-motion-status"><span className="bv-motion-spinner" /><span>{stages[stage]}</span><span className="bv-motion-ellipsis">&middot;&middot;&middot;</span></div>
            </figcaption>
            <div className="bv-motion-progress" aria-hidden="true"><span ref={progress} /></div>
            <span className="sr-only">Illustrative animation: ten exercises feed into BurnVision camera feedback, followed by a sample workout summary. All displayed metrics are examples.</span>
        </figure>
    )
}
