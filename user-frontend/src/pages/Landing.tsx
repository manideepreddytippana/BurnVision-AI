import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
    Activity,
    ArrowDown,
    ArrowUpRight,
    AudioLines,
    Camera,
    Check,
    ChevronDown,
    Flame,
    Menu,
    Play,
    ScanLine,
    Target,
    Users,
    X,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { ThemeToggle } from '../components/ui/ThemeToggle'
import { Brand } from '../components/Brand'
import { LandingClickFlames } from '../components/LandingClickFlames'
import { LandingScrollbar } from '../components/LandingScrollbar'
import {
    workoutPreviews as previews,
    previewExercises as exercises,
    type PreviewExercise,
} from './landingWorkoutPreviews'
import { WorkoutCarousel } from './WorkoutCarousel'
import { WorkoutMotionPanel } from '../components/WorkoutMotionPanel'
import './Landing.css'

const navigation = [
    { href: '#live-workout', label: 'The experience' },
    { href: '#intelligence', label: 'Your insights' },
    { href: '#rooms', label: 'Train together' },
    { href: '#questions', label: 'FAQs' },
]
const progressMetrics = {
    Reps: {
        unit: 'reps',
        values: [18, 26, 0, 32, 22, 36, 28],
        total: '162',
        description: 'reps across your week',
    },
    'Active time': {
        unit: 'min',
        values: [12, 16, 0, 24, 18, 27, 21],
        total: '138',
        description: 'active minutes this week',
    },
    Calories: {
        unit: 'kcal est.',
        values: [34, 49, 0, 45, 36, 54, 42],
        total: '260',
        description: 'estimated kcal this week',
    },
} as const
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const questions = [
    {
        question: 'What do I need to get started?',
        answer: 'A device with a camera, a supported web browser, and enough room to move. Place your device on a stable surface, use good lighting, and keep your whole body in view. Create an account, choose an exercise, and follow the camera setup cues.',
    },
    {
        question: 'How does camera tracking work?',
        answer: 'BurnVision detects body landmarks in your browser and follows the movement of your joints. It uses the selected exercise and range of motion to count completed reps, time supported holds, and provide form cues. Camera angle, lighting, and visibility all affect tracking.',
    },
    {
        question: 'Which exercises can I track?',
        answer: 'Track squats, pushups, lunges, jumping jacks, high knees, burpees, plank, sit-ups, leg raises, and bicycle crunches. Selected exercises include variations such as knee pushups, step jacks, and reduced-range squats. Planks are tracked by hold time.',
    },
    {
        question: 'Are the calorie numbers exact?',
        answer: 'They are estimates. Live workouts estimate energy expenditure from your profile and activity. The prediction studios use biometric and session inputs to estimate calories, and the insights page explains contributing factors. Results vary with your inputs and are not a direct measurement of energy expenditure.',
    },
    {
        question: 'Can I work out with my friends?',
        answer: 'Yes. Workout rooms support two to six people. Pick an exercise challenge, invite others with the room code, and follow the shared timer and leaderboard. Room video lets participants see each other, with camera and microphone controls available during the session.',
    },
    {
        question: 'When is my camera used?',
        answer: 'Camera access is requested when you start a camera-based workout. Solo pose detection runs in your browser. In a workout room, enabled video and pose overlays are shared with the other participants. You can control your camera and microphone in the room.',
    },
]

/** Illustrative landmarks matched to the editorial photos, not live tracking. */
function PoseOverlay({
    exercise = 'Squats',
    className = '',
}: {
    exercise?: PreviewExercise
    className?: string
}) {
    const { points, connections, width, height } = previews[exercise]
    return (
        <svg
            className={`bv-pose ${className}`}
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="xMidYMid slice"
            fill="none"
            aria-hidden="true"
        >
            {connections.map(([a, b]) => (
                <line
                    key={`${a}-${b}`}
                    x1={points[a][0]}
                    y1={points[a][1]}
                    x2={points[b][0]}
                    y2={points[b][1]}
                />
            ))}
            {points.map(([cx, cy], i) => (
                <circle key={i} cx={cx} cy={cy} r={width / 220} />
            ))}
        </svg>
    )
}

export default function Landing(): JSX.Element {
    const { user } = useAuth()
    const [menuOpen, setMenuOpen] = useState(false)
    const [metric, setMetric] = useState<keyof typeof progressMetrics>('Reps')
    const [demoOpen, setDemoOpen] = useState(false)
    const [videoError, setVideoError] = useState(false)
    const landingRef = useRef<HTMLDivElement>(null)
    const dialogRef = useRef<HTMLDialogElement>(null)
    const videoRef = useRef<HTMLVideoElement>(null)
    const startPath = user ? '/workout' : '/register'
    const destination = (path: string) => (user ? path : '/register')
    const progress = progressMetrics[metric]
    const max = Math.max(...progress.values)

    useEffect(() => {
        const root = landingRef.current
        if (
            !root ||
            !('IntersectionObserver' in window) ||
            window.matchMedia('(prefers-reduced-motion: reduce)').matches
        )
            return
        root.classList.add('bv-motion')
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('bv-visible')
                        observer.unobserve(entry.target)
                    }
                })
            },
            { threshold: 0.08 }
        )
        root.querySelectorAll('[data-reveal]').forEach((element) =>
            observer.observe(element)
        )
        return () => {
            observer.disconnect()
            root.classList.remove('bv-motion')
        }
    }, [])

    useEffect(() => {
        if (!demoOpen) return
        const previousOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        return () => {
            document.body.style.overflow = previousOverflow
        }
    }, [demoOpen])

    useEffect(() => {
        if (!menuOpen) return
        const onEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setMenuOpen(false)
        }
        window.addEventListener('keydown', onEscape)
        return () => window.removeEventListener('keydown', onEscape)
    }, [menuOpen])

    const openDemo = () => {
        dialogRef.current?.showModal()
        setDemoOpen(true)
        setVideoError(false)
        videoRef.current?.play().catch(() => {
            /* Native controls remain available if autoplay is blocked. */
        })
    }
    const closeDemo = () => dialogRef.current?.close()

    return (
        <div className="landing" ref={landingRef} id="home">
            <LandingClickFlames rootRef={landingRef} />
            <LandingScrollbar rootRef={landingRef} />
            <a className="bv-skip-link" href="#main-content">
                Skip to content
            </a>
            <header className="bv-header">
                <div className="bv-container bv-nav" data-preloader-reveal>
                    <Brand className="bv-brand" />
                    <nav
                        className="bv-desktop-nav"
                        aria-label="Main navigation"
                    >
                        {navigation.map((link) => (
                            <a key={link.href} href={link.href}>
                                {link.label}
                            </a>
                        ))}
                    </nav>
                    <div className="bv-nav-actions">
                        <ThemeToggle className="bv-theme-toggle" />
                        <Link
                            className="bv-sign-in"
                            to={user ? '/dashboard' : '/login'}
                        >
                            {user ? 'Dashboard' : 'Sign in'}
                        </Link>
                        <Link
                            className="bv-button bv-button-small"
                            to={startPath}
                        >
                            {user ? 'Train now' : 'Get started'}
                            <ArrowUpRight size={15} aria-hidden="true" />
                        </Link>
                        <button
                            className="bv-menu-toggle"
                            aria-label={
                                menuOpen
                                    ? 'Close navigation'
                                    : 'Open navigation'
                            }
                            aria-expanded={menuOpen}
                            aria-controls="bv-mobile-nav"
                            onClick={() => setMenuOpen(!menuOpen)}
                        >
                            {menuOpen ? <X size={22} /> : <Menu size={22} />}
                        </button>
                    </div>
                </div>
                {menuOpen && (
                    <nav
                        id="bv-mobile-nav"
                        className="bv-mobile-nav bv-container"
                        aria-label="Mobile navigation"
                    >
                        {navigation.map((link) => (
                            <a
                                key={link.href}
                                href={link.href}
                                onClick={() => setMenuOpen(false)}
                            >
                                {link.label}
                                <ArrowUpRight size={17} aria-hidden="true" />
                            </a>
                        ))}
                        <Link
                            to={user ? '/dashboard' : '/login'}
                            onClick={() => setMenuOpen(false)}
                        >
                            {user ? 'Dashboard' : 'Sign in'}
                            <ArrowUpRight size={17} aria-hidden="true" />
                        </Link>
                    </nav>
                )}
            </header>

            <main id="main-content">
                <section data-scrollbar-surface="dark" className="bv-hero" aria-labelledby="hero-title">
                    <img
                        className="bv-hero-image"
                        src="/editorial/workout-studio.webp"
                        alt="Athlete performing a bodyweight squat in a training studio"
                        width="1536"
                        height="1024"
                        fetchPriority="high"
                    />
                    <PoseOverlay className="bv-hero-pose" />
                    <div className="bv-container bv-hero-content">
                        <p className="bv-eyebrow" data-preloader-reveal>
                            <span className="bv-status-dot" /> A clearer view of
                            your training
                        </p>
                        <h1 id="hero-title" data-preloader-reveal>
                            Put your
                            <br />
                            effort
                            <br />
                            <span>in focus.</span>
                        </h1>
                        <p className="bv-hero-description" data-preloader-reveal>
                            Your movement. Your feedback. Your next step.
                            <br className="bv-desktop-break" /> Camera-powered
                            workouts that help you see
                            <br className="bv-desktop-break" /> what every rep
                            adds up to.
                        </p>
                        <div className="bv-hero-actions" data-preloader-reveal>
                            <Link className="bv-button" to={startPath}>
                                Start your workout
                                <ArrowUpRight size={19} aria-hidden="true" />
                            </Link>
                            <button className="bv-play-link" onClick={openDemo}>
                                <span>
                                    <Play
                                        size={13}
                                        fill="currentColor"
                                        aria-hidden="true"
                                    />
                                </span>
                                Watch the walkthrough
                            </button>
                        </div>
                        <p className="bv-hero-note" data-preloader-reveal>
                            <Camera size={14} aria-hidden="true" /> Your camera
                            is the starting line.
                        </p>
                    </div>
                    <div
                        className="bv-hero-readout"
                        aria-label="Illustrative squat tracking preview"
                    >
                        <div className="bv-readout-heading">
                            <ScanLine size={16} aria-hidden="true" />
                            <span>Movement in focus</span>
                        </div>
                        <div className="bv-readout-reps">
                            <strong>08</strong>
                            <span>
                                reps
                                <br />
                                Squats
                            </span>
                        </div>
                        <div className="bv-readout-footer">
                            <span className="bv-status-dot" /> Pose overlay ·
                            illustration
                        </div>
                    </div>
                    <div className="bv-hero-bottom bv-container">
                        <span>01 / SHOW UP. WE’LL HELP WITH THE REST.</span>
                        <a href="#the-approach" aria-label="Explore BurnVision">
                            <ArrowDown size={19} />
                        </a>
                        <span>MOVE WITH PURPOSE.</span>
                    </div>
                </section>

                <div className="bv-facts" aria-label="BurnVision at a glance">
                    <div className="bv-container bv-facts-inner">
                        <p>
                            Built around
                            <br />
                            <strong>the way you move.</strong>
                        </p>
                        <div>
                            <strong>10</strong>
                            <span>
                                tracked
                                <br />
                                exercises
                            </span>
                        </div>
                        <div>
                            <strong>2–6</strong>
                            <span>
                                people per
                                <br />
                                workout room
                            </span>
                        </div>
                        <div>
                            <strong>01</strong>
                            <span>
                                camera to
                                <br />
                                get moving
                            </span>
                        </div>
                    </div>
                </div>

                <section
                    id="the-approach"
                    className="bv-container bv-intro bv-section"
                    aria-labelledby="approach-title"
                >
                    <div className="bv-section-heading" data-reveal>
                        <div>
                            <p className="bv-eyebrow bv-section-label">
                                The BurnVision approach
                            </p>
                            <h2 id="approach-title">
                                Less guesswork.
                                <br />
                                <span className="bv-muted-title">
                                    More good reps.
                                </span>
                            </h2>
                        </div>
                        <p className="bv-section-description">
                            Training takes effort. Understanding it shouldn’t.
                            Bring your workout into view, get feedback as you
                            move, and leave with more than a number.
                        </p>
                    </div>
                    <nav
                        className="bv-chapters"
                        aria-label="Explore the experience"
                        data-reveal
                    >
                        {[
                            ['01', 'Move with feedback', '#live-workout'],
                            ['02', 'Understand your effort', '#intelligence'],
                            ['03', 'Find your people', '#rooms'],
                            ['04', 'See it add up', '#progress-section'],
                        ].map(([n, label, href]) => (
                            <a href={href} key={n}>
                                <span>{n}</span>
                                {label}
                                <ArrowDown size={16} aria-hidden="true" />
                            </a>
                        ))}
                    </nav>
                </section>

                <section
                    id="live-workout"
                    className="bv-workout"
                    aria-labelledby="workout-title"
                >
                    <WorkoutCarousel />
                    <div className="bv-container bv-workout-layout bv-section">
                        <div className="bv-workout-copy" data-reveal>
                            <p className="bv-eyebrow bv-section-label">
                                01 / Camera-powered workouts
                            </p>
                            <h2 id="workout-title">
                                Meet your
                                <br />
                                movement.
                            </h2>
                            <p className="bv-section-description">
                                A little feedback can change your next rep. See your
                                pose, follow form cues, and let BurnVision keep
                                count while you focus on moving.
                            </p>
                            <ol className="bv-steps">
                                <li>
                                    <span>01</span>
                                    <div>
                                        <h3>Step into view.</h3>
                                        <p>
                                            Choose an exercise. Set your camera
                                            angle and follow the setup cues.
                                        </p>
                                    </div>
                                </li>
                                <li>
                                    <span>02</span>
                                    <div>
                                        <h3>Find your rhythm.</h3>
                                        <p>
                                            Get rep counts, hold timing, and visual
                                            or voice feedback as you train.
                                        </p>
                                    </div>
                                </li>
                                <li>
                                    <span>03</span>
                                    <div>
                                        <h3>Make it count.</h3>
                                        <p>
                                            Save your session and take your reps,
                                            active time, and estimates with you.
                                        </p>
                                    </div>
                                </li>
                            </ol>
                            <Link className="bv-text-link" to={startPath}>
                                Find your first rep
                                <ArrowUpRight size={18} aria-hidden="true" />
                            </Link>
                        </div>
                        <WorkoutMotionPanel />
                    </div>
                </section>

                <section
                    className="bv-exercises"
                    aria-labelledby="exercises-title"
                >
                    <div className="bv-container bv-exercise-layout">
                        <div>
                            <p className="bv-eyebrow bv-section-label">
                                Your movement library
                            </p>
                            <h2 id="exercises-title">
                                Ten ways
                                <br />
                                to show up.
                            </h2>
                            <p>
                                Bodyweight strength. Cardio. Core.
                                <br />
                                Pick your movement and make it yours.
                            </p>
                        </div>
                        <ol>
                            {exercises.map((name, i) => (
                                <li key={name}>
                                    <span>
                                        {String(i + 1).padStart(2, '0')}
                                    </span>
                                    {name}
                                    {name === 'Plank' && (
                                        <small>timed hold</small>
                                    )}
                                </li>
                            ))}
                        </ol>
                    </div>
                </section>

                <section
                    id="intelligence"
                    className="bv-intelligence bv-section"
                    aria-labelledby="intelligence-title"
                >
                    <div className="bv-container">
                        <div className="bv-section-heading" data-reveal>
                            <div>
                                <p className="bv-eyebrow bv-section-label">
                                    02 / Make sense of your effort
                                </p>
                                <h2 id="intelligence-title">
                                    The number.
                                    <br />
                                    <span className="bv-muted-title">
                                        And the why.
                                    </span>
                                </h2>
                            </div>
                            <p className="bv-section-description">
                                Your training has context. Your insights should
                                too. Explore calorie estimates built from your
                                inputs, understand what influences them, and
                                turn that information into a next step.
                            </p>
                        </div>
                        <div className="bv-insight-grid" data-reveal>
                            <article className="bv-prediction">
                                <div className="bv-mini-heading">
                                    <span>
                                        <Flame size={16} aria-hidden="true" />{' '}
                                        Calorie prediction
                                    </span>
                                    <span>Illustrative result</span>
                                </div>
                                <div className="bv-calorie-value">
                                    186
                                    <span>
                                        kcal
                                        <br />
                                        estimated
                                    </span>
                                </div>
                                <div className="bv-prediction-inputs">
                                    <span>
                                        Duration<strong>30 min</strong>
                                    </span>
                                    <span>
                                        Exercise<strong>Squats</strong>
                                    </span>
                                    <span>
                                        Weight<strong>68 kg</strong>
                                    </span>
                                </div>
                                <div className="bv-feature-copy">
                                    <p className="bv-eyebrow">
                                        Your effort, estimated
                                    </p>
                                    <h3>
                                        Go beyond a one-size-fits-all number.
                                    </h3>
                                    <p>
                                        Use the standard studio for biometric
                                        inputs, or add exercise and training
                                        details in the advanced studio.
                                    </p>
                                    <Link
                                        className="bv-text-link"
                                        to={destination('/calorie-predict')}
                                    >
                                        Explore calorie prediction
                                        <ArrowUpRight
                                            size={17}
                                            aria-hidden="true"
                                        />
                                    </Link>
                                </div>
                            </article>
                            <article className="bv-explanation">
                                <div className="bv-mini-heading">
                                    <span>
                                        <Activity
                                            size={16}
                                            aria-hidden="true"
                                        />{' '}
                                        Behind the estimate
                                    </span>
                                    <span></span>
                                </div>
                                <div
                                    className="bv-factor-list"
                                    aria-label="Illustrative factors in a calorie estimate, not calculated results"
                                >
                                    {[
                                        ['Session duration', '82%'],
                                        ['Exercise type', '64%'],
                                        ['Body weight', '43%'],
                                    ].map(([name, width]) => (
                                        <div key={name}>
                                            <span>{name}</span>
                                            <div aria-hidden="true">
                                                <span style={{ width }} />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <p className="bv-sample-note">

                                    Your explanation is based on your own
                                    prediction.
                                </p>
                                <div className="bv-feature-copy">
                                    <p className="bv-eyebrow">
                                        Insight you can follow
                                    </p>
                                    <h3>
                                        Understand what’s behind your result.
                                    </h3>
                                    <p>
                                        Explore feature attributions and AI
                                        coaching for context on your effort,
                                        training load, hydration, and
                                        progression.
                                    </p>
                                    <Link
                                        className="bv-text-link"
                                        to={destination('/insights')}
                                    >
                                        Get to know your insights
                                        <ArrowUpRight
                                            size={17}
                                            aria-hidden="true"
                                        />
                                    </Link>
                                </div>
                            </article>
                        </div>
                    </div>
                </section>

                <section
                    id="rooms"
                    className="bv-rooms bv-section"
                    data-scrollbar-surface="dark"
                    aria-labelledby="rooms-title"
                >
                    <div className="bv-container">
                        <div className="bv-room-layout">
                            <div className="bv-room-copy" data-reveal>
                                <p className="bv-eyebrow bv-section-label">
                                    03 / Workout rooms
                                </p>
                                <h2 id="rooms-title">
                                    Different places.
                                    <br />
                                    <span>Same energy.</span>
                                </h2>
                                <p className="bv-section-description">
                                    Some days, showing up is easier together.
                                    Bring your people into a shared workout,
                                    find a little friendly competition, and keep
                                    each other moving.
                                </p>
                                <Link
                                    className="bv-button"
                                    to={destination('/rooms')}
                                >
                                    Find your training crew
                                    <ArrowUpRight
                                        size={19}
                                        aria-hidden="true"
                                    />
                                </Link>
                                <div className="bv-room-details">
                                    <span>
                                        <Users size={16} aria-hidden="true" />
                                        2–6 people
                                    </span>
                                    <span>
                                        <Target size={16} aria-hidden="true" />
                                        Shared challenges
                                    </span>
                                    <span>
                                        <AudioLines
                                            size={16}
                                            aria-hidden="true"
                                        />
                                        Voice coaching
                                    </span>
                                </div>
                            </div>
                            <div className="bv-room-preview" data-reveal>
                                <div className="bv-room-top">
                                    <span>
                                        <span className="bv-status-dot" /> The
                                        morning crew
                                    </span>
                                    <span>Room preview</span>
                                </div>
                                <div className="bv-room-timer">
                                    <span>REP CHALLENGE</span>
                                    <strong>02:34</strong>
                                    <span>Sample session</span>
                                </div>
                                <div className="bv-room-cameras">
                                    <figure>
                                        <img
                                            src="/editorial/room-pushups-woman.webp"
                                            alt="Example participant Maya, a woman performing a push-up"
                                            width="1254"
                                            height="1254"
                                            loading="lazy"
                                        />
                                        <figcaption>
                                            <span>Maya</span>
                                            <strong>12 reps</strong>
                                        </figcaption>
                                    </figure>
                                    <figure>
                                        <img
                                            src="/editorial/room-pushups-man.webp"
                                            alt="Example participant Arun, a man performing a push-up"
                                            width="1254"
                                            height="1254"
                                            loading="lazy"
                                        />
                                        <figcaption>
                                            <span>Arun</span>
                                            <strong>10 reps</strong>
                                        </figcaption>
                                    </figure>
                                </div>
                                <div className="bv-room-board">
                                    <span>
                                        <span>01</span>
                                        <strong>Maya</strong>
                                        <span>12 reps</span>
                                    </span>
                                    <span>
                                        <span>02</span>
                                        <strong>Arun</strong>
                                        <span>10 reps</span>
                                    </span>
                                </div>
                                <p className="bv-sample-note">
                                    Example participants and scores. Choose one
                                    exercise per challenge.
                                </p>
                            </div>
                        </div>
                        <div className="bv-room-bottom">
                            <span>One room code. A shared starting line.</span>
                            <p>
                                Create a room. Invite your people. Start
                                together.
                            </p>
                        </div>
                    </div>
                </section>

                <section
                    id="progress-section"
                    className="bv-container bv-progress bv-section"
                    aria-labelledby="progress-title"
                >
                    <div className="bv-progress-copy" data-reveal>
                        <p className="bv-eyebrow bv-section-label">
                            04 / The bigger picture
                        </p>
                        <h2 id="progress-title">
                            Small efforts.
                            <br />
                            <span className="bv-muted-title">
                                A fuller picture.
                            </span>
                        </h2>
                        <p className="bv-section-description">
                            One session is a start. Your history tells the
                            story. Review your workouts, compare exercises, and
                            see how your effort builds across the week.
                        </p>
                        <ul className="bv-progress-benefits">
                            <li>
                                <Check size={16} aria-hidden="true" />
                                Workout history and exercise breakdowns
                            </li>
                            <li>
                                <Check size={16} aria-hidden="true" />
                                Reps, active time, and calorie estimates
                            </li>
                            <li>
                                <Check size={16} aria-hidden="true" />
                                Downloadable workout summaries
                            </li>
                        </ul>
                        <Link
                            className="bv-text-link"
                            to={destination('/stats')}
                        >
                            See your training take shape
                            <ArrowUpRight size={18} aria-hidden="true" />
                        </Link>
                    </div>
                    <figure className="bv-progress-chart" data-reveal>
                        <figcaption>
                            <span>Your week in motion</span>
                            <span>Sample data</span>
                        </figcaption>
                        <div
                            className="bv-chart-selector"
                            aria-label="Choose a progress metric"
                        >
                            {(
                                Object.keys(
                                    progressMetrics
                                ) as (keyof typeof progressMetrics)[]
                            ).map((name) => (
                                <button
                                    key={name}
                                    aria-pressed={metric === name}
                                    onClick={() => setMetric(name)}
                                >
                                    {name}
                                </button>
                            ))}
                        </div>
                        <div
                            className="bv-chart-total"
                            aria-live="polite"
                            aria-atomic="true"
                        >
                            <strong>{progress.total}</strong>
                            <span>{progress.description}</span>
                            <Activity size={28} aria-hidden="true" />
                        </div>
                        <div className="bv-chart-plot">
                            <div className="bv-chart-grid" aria-hidden="true">
                                <span />
                                <span />
                                <span />
                                <span />
                            </div>
                            <div
                                className="bv-chart-bars"
                                role="img"
                                aria-label={`${metric}: ${days.map((day, i) => `${day}, ${progress.values[i]} ${progress.unit}`).join('; ')}. Sample data.`}
                            >
                                {days.map((day, i) => (
                                    <div key={day} aria-hidden="true">
                                        <div className="bv-chart-track">
                                            <span
                                                className={
                                                    i === 5
                                                        ? 'bv-bar-highlight'
                                                        : ''
                                                }
                                                style={{
                                                    height: `${(progress.values[i] / max) * 100}%`,
                                                }}
                                            >
                                                <small>
                                                    {progress.values[i]}
                                                </small>
                                            </span>
                                        </div>
                                        <span>{day}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="bv-chart-footer">
                            <span className="bv-status-dot" />
                            <span>
                                Every session has a place in your story.
                            </span>
                        </div>
                    </figure>
                </section>

                <section
                    id="questions"
                    className="bv-faq bv-section"
                    aria-labelledby="questions-title"
                >
                    <div className="bv-container bv-faq-layout">
                        <div data-reveal>
                            <p className="bv-eyebrow bv-section-label">
                                Before your first rep
                            </p>
                            <h2 id="questions-title">
                                A few things
                                <br />
                                to know.
                            </h2>
                            <button className="bv-text-link" onClick={openDemo}>
                                Take the walkthrough
                                <Play size={16} aria-hidden="true" />
                            </button>
                        </div>
                        <div className="bv-questions" data-reveal>
                            {questions.map(({ question, answer }, i) => (
                                <details key={question}>
                                    <summary>
                                        <span className="bv-question-number">
                                            {String(i + 1).padStart(2, '0')}
                                        </span>
                                        <span>{question}</span>
                                        <ChevronDown
                                            size={18}
                                            aria-hidden="true"
                                        />
                                    </summary>
                                    <p>{answer}</p>
                                </details>
                            ))}
                        </div>
                    </div>
                </section>

                <section
                    className="bv-final-cta"
                    data-scrollbar-surface="orange"
                    aria-labelledby="start-title"
                >
                    <div className="bv-container">
                        <div className="bv-cta-top">
                            <p className="bv-eyebrow">
                                You bring the effort. We bring the perspective.
                            </p>
                            <ScanLine
                                size={34}
                                strokeWidth={1.25}
                                aria-hidden="true"
                            />
                        </div>
                        <div className="bv-cta-bottom">
                            <h2 id="start-title">
                                Your next rep
                                <br />
                                starts here.
                            </h2>
                            <div>
                                <p>
                                    Make a little room.
                                    <br />
                                    See what you can do.
                                </p>
                                <Link
                                    className="bv-button bv-button-dark"
                                    to={startPath}
                                >
                                    Let’s get moving
                                    <ArrowUpRight
                                        size={20}
                                        aria-hidden="true"
                                    />
                                </Link>
                            </div>
                        </div>
                    </div>
                </section>
            </main>

            <footer className="bv-footer">
                <div className="bv-container">
                    <div className="bv-footer-top">
                        <div>
                            <Brand className="bv-brand" />
                            <p>A clearer view of your training.</p>
                        </div>
                        <nav aria-label="Footer navigation">
                            <a href="#live-workout">The experience</a>
                            <a href="#intelligence">Your insights</a>
                            <a href="#rooms">Workout rooms</a>
                            <a href="#questions">FAQs</a>
                            <Link to={user ? '/dashboard' : '/login'}>
                                {user ? 'Dashboard' : 'Sign in'}
                                <ArrowUpRight size={14} aria-hidden="true" />
                            </Link>
                        </nav>
                    </div>
                    <div className="bv-footer-wordmark" aria-hidden="true">
                        BURNVISION
                    </div>
                    <div className="bv-footer-bottom">
                        <small>
                            © {new Date().getFullYear()} BurnVision. Every rep
                            is a beginning.
                        </small>
                        <a href="#home">
                            Back to top
                            <ArrowUpRight size={14} aria-hidden="true" />
                        </a>
                    </div>
                </div>
            </footer>

            <dialog
                className="bv-demo-dialog"
                ref={dialogRef}
                aria-labelledby="demo-title"
                onClose={() => {
                    setDemoOpen(false)
                    videoRef.current?.pause()
                }}
                onClick={(event) => {
                    if (event.target === event.currentTarget) closeDemo()
                }}
            >
                <div className="bv-demo-content">
                    <div className="bv-demo-heading">
                        <h2 id="demo-title">
                            A workout, from start to finish.
                        </h2>
                        <button
                            aria-label="Close walkthrough"
                            onClick={closeDemo}
                        >
                            <X size={23} />
                        </button>
                    </div>
                    <video
                        ref={videoRef}
                        controls
                        playsInline
                        preload="none"
                        src="/demo.mp4"
                        onError={() => setVideoError(true)}
                        aria-label="BurnVision workout walkthrough"
                    />
                    {videoError && (
                        <p role="alert">
                            The video couldn’t play in this browser.{' '}
                            <a href="/demo.mp4">Open the walkthrough video</a>.
                        </p>
                    )}
                    <p>See the workout experience before stepping into view.</p>
                </div>
            </dialog>
        </div>
    )
}
