import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { ThemeToggle } from '../components/ui/ThemeToggle'
import {
    ArrowRight,
    Play,
    Utensils,
    BarChart3,
    Target,
    Camera,
    Flame,
    Zap,
    Shield,
    Activity,
    ChevronDown,
    Menu,
    X,
    CheckCircle2,
    Dumbbell,
    Sparkles,
    TrendingDown,
    Plus,
    Home,
    Clock,
    User,
    Check
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

export default function Landing(): JSX.Element {
    const navigate = useNavigate()
    const { user } = useAuth()
    const [scrolled, setScrolled] = useState(false)
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
    const [isDemoOpen, setIsDemoOpen] = useState(false)
    const [isVideoPlaying, setIsVideoPlaying] = useState(false)
    const [videoDuration, setVideoDuration] = useState<string>('2:34 min')
    const videoRef = useRef<HTMLVideoElement>(null)
    const modalVideoRef = useRef<HTMLVideoElement>(null)
    const [progressMetric, setProgressMetric] = useState<'calories' | 'reps' | 'form' | 'minutes'>('calories')
    const [activeFaq, setActiveFaq] = useState<number | null>(null)

    useEffect(() => {
        const handleScroll = () => {
            setScrolled(window.scrollY > 20)
        }
        window.addEventListener('scroll', handleScroll, { passive: true })
        return () => window.removeEventListener('scroll', handleScroll)
    }, [])

    useEffect(() => {
        if (mobileMenuOpen || isDemoOpen) {
            document.body.style.overflow = 'hidden'
        } else {
            document.body.style.overflow = 'auto'
        }
        return () => {
            document.body.style.overflow = 'auto'
        }
    }, [mobileMenuOpen, isDemoOpen])

    // Dynamic Chart Data based on selected tab (Reflecting BurnVision Kinematic & Workout Data)
    const chartData = {
        calories: {
            goal: 500,
            bars: [
                { day: 'Mon', val: 380, height: '72%' },
                { day: 'Tue', val: 450, height: '85%' },
                { day: 'Wed', val: 320, height: '62%' },
                { day: 'Thu', val: 520, height: '95%' },
                { day: 'Fri', val: 410, height: '78%' },
                { day: 'Sat', val: 610, height: '100%' },
                { day: 'Sun', val: 480, height: '88%' },
            ],
            unit: 'kcal',
            label: 'Daily Calories Burned',
        },
        reps: {
            goal: 150,
            bars: [
                { day: 'Mon', val: 110, height: '70%' },
                { day: 'Tue', val: 145, height: '88%' },
                { day: 'Wed', val: 95, height: '60%' },
                { day: 'Thu', val: 160, height: '96%' },
                { day: 'Fri', val: 125, height: '78%' },
                { day: 'Sat', val: 175, height: '100%' },
                { day: 'Sun', val: 130, height: '82%' },
            ],
            unit: 'reps',
            label: 'Exercise Repetitions',
        },
        form: {
            goal: 95,
            bars: [
                { day: 'Mon', val: 88, height: '82%' },
                { day: 'Tue', val: 92, height: '88%' },
                { day: 'Wed', val: 90, height: '85%' },
                { day: 'Thu', val: 95, height: '95%' },
                { day: 'Fri', val: 91, height: '86%' },
                { day: 'Sat', val: 96, height: '98%' },
                { day: 'Sun', val: 94, height: '92%' },
            ],
            unit: '%',
            label: 'Avg Form Quality Score',
        },
        minutes: {
            goal: 40,
            bars: [
                { day: 'Mon', val: 25, height: '65%' },
                { day: 'Tue', val: 32, height: '80%' },
                { day: 'Wed', val: 20, height: '52%' },
                { day: 'Thu', val: 38, height: '92%' },
                { day: 'Fri', val: 30, height: '76%' },
                { day: 'Sat', val: 45, height: '100%' },
                { day: 'Sun', val: 34, height: '85%' },
            ],
            unit: 'min',
            label: 'Active Workout Minutes',
        },
    }

    const currentChart = chartData[progressMetric]

    return (
        <div className="min-h-screen bg-[#F7F5EF] dark:bg-[#141614] text-[#171917] dark:text-[#F4F2EA] transition-colors duration-300 font-sans selection:bg-[#DCE7DD] selection:text-[#16563F]">

            {/* ========================================================
                SECTION 01: MINIMAL EDITORIAL HEADER
            ======================================================== */}
            <header className={`sticky top-0 z-40 w-full transition-all duration-300 ${
                scrolled
                    ? 'bg-[#F7F5EF]/95 dark:bg-[#141614]/95 backdrop-blur-md border-b border-[#D9D8D0]/80 dark:border-[#343933]/80 shadow-[0_4px_20px_rgba(23,25,23,0.03)]'
                    : 'bg-transparent border-b border-transparent'
            }`}>
                <div className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16 h-20 flex items-center justify-between">
                    
                    {/* Brand in High-Contrast Editorial Serif */}
                    <div 
                        onClick={() => navigate('/')}
                        className="cursor-pointer select-none group flex items-center gap-2.5"
                    >
                        <img
                            src="/grey_logo.png"
                            alt="BurnVision"
                            className="h-8 sm:h-9 w-auto object-contain block dark:hidden shrink-0 transition-transform duration-200 group-hover:scale-105"
                        />
                        <img
                            src="/light_logo.png"
                            alt="BurnVision"
                            className="h-8 sm:h-9 w-auto object-contain hidden dark:block shrink-0 transition-transform duration-200 group-hover:scale-105"
                        />
                        <span className="font-serif text-[26px] sm:text-[30px] tracking-tight text-[#171917] dark:text-[#F4F2EA] font-normal group-hover:text-[#16563F] dark:group-hover:text-[#75A88A] transition-colors">
                            BurnVision
                        </span>
                    </div>

                    {/* Centered Desktop Navigation */}
                    <nav className="hidden md:flex items-center gap-8 lg:gap-10">
                        <a 
                            href="#home"
                            className="text-sm font-medium text-[#171917] dark:text-[#F4F2EA] relative py-1 border-b-[1.5px] border-[#171917] dark:border-[#F4F2EA] transition-colors"
                        >
                            Home
                        </a>
                        <a 
                            href="#features"
                            className="text-sm font-medium text-[#565A55] dark:text-[#C6C9C2] hover:text-[#171917] dark:hover:text-[#F4F2EA] transition-colors"
                        >
                            Features
                        </a>
                        <a 
                            href="#how-it-works"
                            className="text-sm font-medium text-[#565A55] dark:text-[#C6C9C2] hover:text-[#171917] dark:hover:text-[#F4F2EA] transition-colors"
                        >
                            How it Works
                        </a>
                        <a 
                            href="#motion-ai"
                            className="text-sm font-medium text-[#565A55] dark:text-[#C6C9C2] hover:text-[#171917] dark:hover:text-[#F4F2EA] transition-colors"
                        >
                            Motion AI
                        </a>
                        <a 
                            href="#demo"
                            className="text-sm font-medium text-[#565A55] dark:text-[#C6C9C2] hover:text-[#171917] dark:hover:text-[#F4F2EA] transition-colors"
                        >
                            Demo
                        </a>
                    </nav>

                    {/* Right Action Buttons */}
                    <div className="flex items-center gap-3 sm:gap-4">
                        <ThemeToggle />

                        {user ? (
                            <button
                                onClick={() => navigate('/dashboard')}
                                className="bg-[#16563F] hover:bg-[#0F4633] text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-all shadow-sm hover:translate-y-[-1px] flex items-center gap-1.5"
                            >
                                <span>Dashboard</span>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        ) : (
                            <>
                                <button
                                    onClick={() => navigate('/login')}
                                    className="hidden sm:inline-block text-sm font-medium text-[#171917] dark:text-[#F4F2EA] hover:text-[#16563F] dark:hover:text-[#75A88A] px-2 py-1 transition-colors"
                                >
                                    Sign in
                                </button>
                                <button
                                    onClick={() => navigate('/register')}
                                    className="bg-[#16563F] hover:bg-[#0F4633] text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-all shadow-sm hover:translate-y-[-1px] flex items-center gap-1.5"
                                >
                                    <span>Get Started</span>
                                    <ArrowRight className="w-4 h-4" />
                                </button>
                            </>
                        )}

                        {/* Mobile Menu Button */}
                        <button
                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                            className="md:hidden w-9 h-9 rounded-lg border border-[#D9D8D0] dark:border-[#343933] flex items-center justify-center text-[#171917] dark:text-[#F4F2EA]"
                            aria-label="Toggle mobile menu"
                        >
                            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                        </button>
                    </div>

                </div>
            </header>

            {/* Mobile Drawer Menu */}
            <AnimatePresence>
                {mobileMenuOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="md:hidden fixed inset-x-0 top-20 z-30 bg-[#FBFAF6] dark:bg-[#1B1E1A] border-b border-[#D9D8D0] dark:border-[#343933] p-6 shadow-xl"
                    >
                        <nav className="flex flex-col gap-4 text-center">
                            <a
                                href="#home"
                                onClick={() => setMobileMenuOpen(false)}
                                className="font-serif text-xl text-[#171917] dark:text-[#F4F2EA] py-1"
                            >
                                Home
                            </a>
                            <a
                                href="#features"
                                onClick={() => setMobileMenuOpen(false)}
                                className="font-serif text-xl text-[#171917] dark:text-[#F4F2EA] py-1"
                            >
                                Features
                            </a>
                            <a
                                href="#how-it-works"
                                onClick={() => setMobileMenuOpen(false)}
                                className="font-serif text-xl text-[#171917] dark:text-[#F4F2EA] py-1"
                            >
                                How it Works
                            </a>
                            <a
                                href="#motion-ai"
                                onClick={() => setMobileMenuOpen(false)}
                                className="font-serif text-xl text-[#171917] dark:text-[#F4F2EA] py-1"
                            >
                                Motion AI
                            </a>
                            <a
                                href="#demo"
                                onClick={() => setMobileMenuOpen(false)}
                                className="font-serif text-xl text-[#171917] dark:text-[#F4F2EA] py-1"
                            >
                                Demo
                            </a>
                            <div className="pt-4 border-t border-[#D9D8D0] dark:border-[#343933] flex flex-col gap-3">
                                {!user ? (
                                    <>
                                        <button
                                            onClick={() => {
                                                setMobileMenuOpen(false)
                                                navigate('/login')
                                            }}
                                            className="w-full py-2.5 rounded-lg border border-[#D9D8D0] text-sm font-medium"
                                        >
                                            Sign in
                                        </button>
                                        <button
                                            onClick={() => {
                                                setMobileMenuOpen(false)
                                                navigate('/register')
                                            }}
                                            className="w-full py-3 rounded-lg bg-[#16563F] text-white text-sm font-medium flex items-center justify-center gap-2"
                                        >
                                            Get Started <ArrowRight className="w-4 h-4" />
                                        </button>
                                    </>
                                ) : (
                                    <button
                                        onClick={() => {
                                            setMobileMenuOpen(false)
                                            navigate('/dashboard')
                                        }}
                                        className="w-full py-3 rounded-lg bg-[#16563F] text-white text-sm font-medium"
                                    >
                                        Go to Dashboard
                                    </button>
                                )}
                            </div>
                        </nav>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ========================================================
                SECTION 02: HERO SECTION (EXACT REFERENCE 2-COLUMN SPLIT)
            ======================================================== */}
            <section id="home" className="relative pt-6 sm:pt-10 lg:pt-12 pb-16 lg:pb-24 overflow-hidden">
                <div className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16">
                    <div className="grid lg:grid-cols-12 gap-12 lg:gap-8 xl:gap-14 items-center">

                        {/* LEFT COLUMN: Editorial Typography & Actions */}
                        <div className="lg:col-span-6 xl:col-span-6 flex flex-col justify-center">

                            {/* Eyebrow with leading rule */}
                            <motion.div
                                initial={{ opacity: 0, y: 12 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.5 }}
                                className="flex items-center gap-3 mb-6 sm:mb-8"
                            >
                                <span className="w-6 h-[1.5px] bg-[#777B74]" />
                                <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.16em] text-[#777B74]">
                                    YOUR HEALTH, SIMPLIFIED
                                </span>
                            </motion.div>

                            {/* Large High-Contrast Display Serif Headline */}
                            <motion.h1
                                initial={{ opacity: 0, y: 18 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.6, delay: 0.1 }}
                                className="font-serif text-5xl sm:text-6xl md:text-7xl lg:text-[76px] xl:text-[84px] leading-[0.98] tracking-tight text-[#171917] dark:text-[#F4F2EA] mb-6 sm:mb-7 font-normal"
                            >
                                Track your<br />
                                workouts.<br />
                                <span className="text-[#16563F] dark:text-[#75A88A]">
                                    Precision calorie burn.
                                </span>
                            </motion.h1>

                            {/* Muted Supporting Copy */}
                            <motion.p
                                initial={{ opacity: 0, y: 16 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.6, delay: 0.2 }}
                                className="text-base sm:text-lg lg:text-[19px] text-[#565A55] dark:text-[#C6C9C2] leading-relaxed max-w-[540px] mb-8 sm:mb-10 font-normal"
                            >
                                Track reps via on-device computer vision, compute accurate calorie burn with machine learning, and get real-time form correction — without wearables.
                            </motion.p>

                            {/* Primary & Secondary Action CTAs */}
                            <motion.div
                                initial={{ opacity: 0, y: 16 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.6, delay: 0.3 }}
                                className="flex flex-wrap items-center gap-4 sm:gap-6 mb-12 sm:mb-14"
                            >
                                <button
                                    onClick={() => navigate(user ? '/dashboard' : '/register')}
                                    className="bg-[#16563F] hover:bg-[#0F4633] text-white font-medium text-[15px] px-7 py-3.5 rounded-lg shadow-sm hover:translate-y-[-1px] transition-all inline-flex items-center gap-2 group"
                                >
                                    <span>Get Started</span>
                                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                                </button>

                                <button
                                    onClick={() => {
                                        const demoEl = document.getElementById('demo')
                                        if (demoEl) {
                                            demoEl.scrollIntoView({ behavior: 'smooth' })
                                            setTimeout(() => {
                                                if (videoRef.current) {
                                                    videoRef.current.play()
                                                    setIsVideoPlaying(true)
                                                }
                                            }, 400)
                                        } else {
                                            setIsDemoOpen(true)
                                        }
                                    }}
                                    className="inline-flex items-center gap-3 text-[15px] font-medium text-[#171917] dark:text-[#F4F2EA] hover:text-[#16563F] dark:hover:text-[#75A88A] transition-colors py-2 px-2 group"
                                >
                                    <span className="w-9 h-9 rounded-full border border-[#D9D8D0] dark:border-[#343933] flex items-center justify-center group-hover:border-[#16563F] group-hover:bg-[#EEF3EC] dark:group-hover:bg-[#242823] transition-all">
                                        <Play className="w-3.5 h-3.5 fill-[#171917] dark:fill-[#F4F2EA] text-[#171917] dark:text-[#F4F2EA] ml-0.5" />
                                    </span>
                                    <span>Watch Demo</span>
                                </button>
                            </motion.div>

                            {/* Trust Metrics with Thin Vertical Separators */}
                            <motion.div
                                initial={{ opacity: 0, y: 16 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.6, delay: 0.4 }}
                                className="flex items-center divide-x divide-[#D9D8D0] dark:divide-[#343933] pt-4"
                            >
                                <div className="pr-6 sm:pr-8">
                                    <div className="font-serif text-3xl sm:text-4xl text-[#171917] dark:text-[#F4F2EA] font-normal">
                                        50K+
                                    </div>
                                    <div className="text-xs text-[#777B74] mt-1 font-medium">
                                        Active Users
                                    </div>
                                </div>
                                <div className="px-6 sm:px-8">
                                    <div className="font-serif text-3xl sm:text-4xl text-[#171917] dark:text-[#F4F2EA] font-normal">
                                        4.8 ★
                                    </div>
                                    <div className="text-xs text-[#777B74] mt-1 font-medium">
                                        App Rating
                                    </div>
                                </div>
                                <div className="pl-6 sm:pl-8">
                                    <div className="font-serif text-3xl sm:text-4xl text-[#171917] dark:text-[#F4F2EA] font-normal">
                                        95%
                                    </div>
                                    <div className="text-xs text-[#777B74] mt-1 font-medium">
                                        Meet Their Goals
                                    </div>
                                </div>
                            </motion.div>

                        </div>

                        {/* RIGHT COLUMN: Layered Editorial Product Visual (Exact reference match) */}
                        <div className="lg:col-span-6 xl:col-span-6 relative flex justify-center lg:justify-end items-center">
                            
                            {/* Editorial Fitness Environment Backdrop */}
                            <div className="relative w-full max-w-[620px] aspect-[4/3] sm:aspect-[16/11] flex items-center justify-center">

                                {/* Soft Background Fitness Vignette */}
                                <div className="absolute inset-0 rounded-3xl overflow-hidden pointer-events-none opacity-90">
                                    <img 
                                        src="/hero_mockup_reference.jpg" 
                                        alt="Editorial fitness training environment"
                                        className="w-full h-full object-cover object-center filter saturate-[0.95] contrast-[1.02]"
                                        onError={(e) => {
                                            // Fallback to warm gradient backdrop if local crop not yet loaded
                                            e.currentTarget.style.display = 'none';
                                        }}
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-tr from-[#F7F5EF]/80 via-transparent to-[#F7F5EF]/30 dark:from-[#141614]/80 dark:to-transparent" />
                                </div>

                                {/* Interactive Phone Mockup (Center Foreground) */}
                                <motion.div 
                                    initial={{ opacity: 0, y: 25 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.7, delay: 0.2 }}
                                    className="relative z-10 w-[240px] sm:w-[275px] md:w-[290px] rounded-[38px] p-2.5 sm:p-3 bg-[#111311] shadow-[0_24px_60px_rgba(23,25,23,0.18)] border border-[#2B2F2A] shrink-0"
                                >
                                    <div className="rounded-[30px] bg-white dark:bg-[#1A1D1A] overflow-hidden p-3.5 pt-2.5 text-[#171917] dark:text-[#F4F2EA]">
                                        
                                        {/* Phone Status Bar */}
                                        <div className="flex items-center justify-between text-[11px] font-semibold text-[#171917] dark:text-[#F4F2EA] mb-2 px-1">
                                            <span>9:41</span>
                                            {/* Dynamic Island pill */}
                                            <div className="w-16 h-3 bg-black rounded-full" />
                                            {/* Avatar */}
                                            <div className="w-5 h-5 rounded-full overflow-hidden border border-[#D9D8D0]">
                                                <img 
                                                    src="/favicon.png" 
                                                    alt="Mani" 
                                                    className="w-full h-full object-cover"
                                                />
                                            </div>
                                        </div>

                                        {/* User Greeting */}
                                        <div className="mb-3 px-1">
                                            <h4 className="text-xs sm:text-sm font-semibold text-[#171917] dark:text-[#F4F2EA]">
                                                Good morning, Mani 👋
                                            </h4>
                                            <p className="text-[10px] text-[#777B74]">
                                                Let's stay consistent today.
                                            </p>
                                        </div>

                                        {/* Circular Workout Calorie Burn Card */}
                                        <div className="flex flex-col items-center justify-center my-2 p-3 rounded-2xl bg-[#FBFAF6] dark:bg-[#141614] border border-[#E7E5DE] dark:border-[#2C302B]">
                                            <div className="relative w-28 h-28 flex items-center justify-center">
                                                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                                                    <circle
                                                        cx="50"
                                                        cy="50"
                                                        r="40"
                                                        stroke="#DCE7DD"
                                                        strokeWidth="8"
                                                        fill="transparent"
                                                    />
                                                    <circle
                                                        cx="50"
                                                        cy="50"
                                                        r="40"
                                                        stroke="#16563F"
                                                        strokeWidth="8"
                                                        strokeDasharray="251.2"
                                                        strokeDashoffset="62"
                                                        strokeLinecap="round"
                                                        fill="transparent"
                                                    />
                                                </svg>
                                                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                                                    <span className="font-serif text-xl sm:text-2xl font-medium text-[#171917] dark:text-[#F4F2EA] leading-none">
                                                        450
                                                    </span>
                                                    <span className="text-[9px] text-[#777B74] mt-0.5">
                                                        kcal burned today
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Workout Session Stat Pills */}
                                            <div className="grid grid-cols-3 gap-2 w-full text-center mt-2.5 pt-2 border-t border-[#E7E5DE] dark:border-[#2C302B]">
                                                <div>
                                                    <div className="text-[11px] font-semibold text-[#16563F] dark:text-[#75A88A]">94%</div>
                                                    <div className="text-[9px] text-[#777B74]">Form Score</div>
                                                </div>
                                                <div>
                                                    <div className="text-[11px] font-semibold text-[#171917] dark:text-[#F4F2EA]">135</div>
                                                    <div className="text-[9px] text-[#777B74]">Total Reps</div>
                                                </div>
                                                <div>
                                                    <div className="text-[11px] font-semibold text-[#171917] dark:text-[#F4F2EA]">28m</div>
                                                    <div className="text-[9px] text-[#777B74]">Active Time</div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Completed Exercises List */}
                                        <div className="mt-2.5 px-1">
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-[11px] font-semibold text-[#171917] dark:text-[#F4F2EA]">Today's Exercises</span>
                                                <span 
                                                    onClick={() => navigate('/workout')}
                                                    className="text-[9px] text-[#16563F] dark:text-[#75A88A] font-medium cursor-pointer hover:underline"
                                                >
                                                    Start live →
                                                </span>
                                            </div>

                                            <div className="space-y-1.5">
                                                {/* Exercise 1 */}
                                                <div className="flex items-center justify-between p-1.5 rounded-lg bg-[#FBFAF6] dark:bg-[#141614] border border-[#E7E5DE] dark:border-[#2C302B]">
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-6 h-6 rounded-md bg-[#EEF3EC] dark:bg-[#242823] flex items-center justify-center text-xs">
                                                            🏋️
                                                        </div>
                                                        <div>
                                                            <div className="text-[10px] font-medium text-[#171917] dark:text-[#F4F2EA] leading-tight">Bodyweight Squats</div>
                                                            <div className="text-[8px] text-[#777B74]">25 reps • 42 kcal</div>
                                                        </div>
                                                    </div>
                                                    <span className="text-[8px] font-semibold px-1.5 py-0.5 rounded bg-[#DCE7DD] dark:bg-[#2A342B] text-[#16563F] dark:text-[#75A88A]">
                                                        96% Form
                                                    </span>
                                                </div>

                                                {/* Exercise 2 */}
                                                <div className="flex items-center justify-between p-1.5 rounded-lg bg-[#FBFAF6] dark:bg-[#141614] border border-[#E7E5DE] dark:border-[#2C302B]">
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-6 h-6 rounded-md bg-[#EEF3EC] dark:bg-[#242823] flex items-center justify-center text-xs">
                                                            💪
                                                        </div>
                                                        <div>
                                                            <div className="text-[10px] font-medium text-[#171917] dark:text-[#F4F2EA] leading-tight">Standard Pushups</div>
                                                            <div className="text-[8px] text-[#777B74]">30 reps • 35 kcal</div>
                                                        </div>
                                                    </div>
                                                    <span className="text-[8px] font-semibold px-1.5 py-0.5 rounded bg-[#DCE7DD] dark:bg-[#2A342B] text-[#16563F] dark:text-[#75A88A]">
                                                        94% Form
                                                    </span>
                                                </div>

                                                {/* Exercise 3 */}
                                                <div className="flex items-center justify-between p-1.5 rounded-lg bg-[#FBFAF6] dark:bg-[#141614] border border-[#E7E5DE] dark:border-[#2C302B]">
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-6 h-6 rounded-md bg-[#EEF3EC] dark:bg-[#242823] flex items-center justify-center text-xs">
                                                            ⚡
                                                        </div>
                                                        <div>
                                                            <div className="text-[10px] font-medium text-[#171917] dark:text-[#F4F2EA] leading-tight">Jumping Jacks</div>
                                                            <div className="text-[8px] text-[#777B74]">45 reps • 52 kcal</div>
                                                        </div>
                                                    </div>
                                                    <span className="text-[8px] font-semibold px-1.5 py-0.5 rounded bg-[#DCE7DD] dark:bg-[#2A342B] text-[#16563F] dark:text-[#75A88A]">
                                                        98% Form
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Phone Bottom Nav */}
                                        <div className="flex items-center justify-around pt-3 mt-2 border-t border-[#E7E5DE] dark:border-[#2C302B] text-[#777B74]">
                                            <div className="flex flex-col items-center text-[#16563F] dark:text-[#75A88A]">
                                                <Home className="w-3.5 h-3.5" />
                                                <span className="text-[8px] mt-0.5 font-medium">Home</span>
                                            </div>
                                            <div 
                                                onClick={() => navigate('/workout')}
                                                className="flex flex-col items-center cursor-pointer hover:text-[#171917] dark:hover:text-[#F4F2EA]"
                                            >
                                                <Camera className="w-3.5 h-3.5" />
                                                <span className="text-[8px] mt-0.5">Workout</span>
                                            </div>
                                            <div 
                                                onClick={() => navigate('/stats')}
                                                className="flex flex-col items-center cursor-pointer hover:text-[#171917] dark:hover:text-[#F4F2EA]"
                                            >
                                                <BarChart3 className="w-3.5 h-3.5" />
                                                <span className="text-[8px] mt-0.5">Stats</span>
                                            </div>
                                            <div 
                                                onClick={() => navigate('/profile')}
                                                className="flex flex-col items-center cursor-pointer hover:text-[#171917] dark:hover:text-[#F4F2EA]"
                                            >
                                                <User className="w-3.5 h-3.5" />
                                                <span className="text-[8px] mt-0.5">Profile</span>
                                            </div>
                                        </div>

                                    </div>
                                </motion.div>

                                {/* Floating "Your Progress" Analytics Card (Overlapping to the Right) */}
                                <motion.div
                                    initial={{ opacity: 0, x: 20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ duration: 0.7, delay: 0.35 }}
                                    className="hidden sm:block absolute right-0 top-1/2 -translate-y-1/2 translate-x-4 md:translate-x-8 z-20 w-[270px] md:w-[310px] rounded-2xl bg-[#FBFAF6] dark:bg-[#1B1E1A] p-4 sm:p-5 border border-[#D9D8D0] dark:border-[#343933] shadow-[0_20px_50px_rgba(23,25,23,0.10)]"
                                >
                                    <div className="flex items-center justify-between mb-3">
                                        <h4 className="font-serif text-base font-medium text-[#171917] dark:text-[#F4F2EA]">
                                            Your Progress
                                        </h4>
                                        <div className="flex items-center gap-1 text-[11px] text-[#777B74] cursor-pointer">
                                            <span>This Week</span>
                                            <ChevronDown className="w-3 h-3" />
                                        </div>
                                    </div>

                                    {/* Metric Switcher Tabs */}
                                    <div className="flex items-center gap-1.5 p-1 rounded-lg bg-[#EFEEE7] dark:bg-[#242823] mb-4">
                                        {(['calories', 'reps', 'form', 'minutes'] as const).map((tab) => (
                                            <button
                                                key={tab}
                                                onClick={() => setProgressMetric(tab)}
                                                className={`flex-1 py-1 text-[10px] sm:text-[11px] rounded-md font-medium capitalize transition-all ${
                                                    progressMetric === tab
                                                        ? 'bg-white dark:bg-[#141614] text-[#16563F] dark:text-[#75A88A] shadow-xs'
                                                        : 'text-[#777B74] hover:text-[#171917] dark:hover:text-[#F4F2EA]'
                                                }`}
                                            >
                                                {tab === 'minutes' ? 'Active' : tab}
                                            </button>
                                        ))}
                                    </div>

                                    {/* Bar Chart with Dashed Goal Line */}
                                    <div className="relative h-28 w-full flex items-end justify-between px-1 mb-4 pt-4 border-b border-[#E7E5DE] dark:border-[#2C302B]">
                                        {/* Goal line */}
                                        <div className="absolute top-4 left-0 right-0 border-b border-dashed border-[#777B74]/50 flex items-center justify-end">
                                            <span className="text-[9px] text-[#777B74] bg-[#FBFAF6] dark:bg-[#1B1E1A] pl-1">
                                                Goal
                                            </span>
                                        </div>

                                        {currentChart.bars.map((item, idx) => (
                                            <div key={idx} className="flex flex-col items-center gap-1.5 flex-1 group">
                                                <div className="w-full flex items-end justify-center h-20">
                                                    <div 
                                                        style={{ height: item.height }}
                                                        className="w-3 sm:w-3.5 bg-[#16563F] dark:bg-[#75A88A] rounded-t-sm group-hover:bg-[#0F4633] transition-all"
                                                    />
                                                </div>
                                                <span className="text-[9px] text-[#777B74]">
                                                    {item.day}
                                                </span>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Mini Stat Cards */}
                                    <div className="grid grid-cols-2 gap-2.5">
                                        <div className="p-2.5 rounded-xl bg-white dark:bg-[#141614] border border-[#E7E5DE] dark:border-[#2C302B]">
                                            <div className="text-[10px] text-[#777B74]">Form Accuracy</div>
                                            <div className="text-sm font-semibold text-[#171917] dark:text-[#F4F2EA] mt-0.5">
                                                94.2%
                                            </div>
                                            <div className="text-[9px] text-[#16563F] dark:text-[#75A88A] flex items-center gap-0.5 mt-0.5 font-medium">
                                                <span>↑ 3.8% this week</span>
                                            </div>
                                        </div>

                                        <div className="p-2.5 rounded-xl bg-white dark:bg-[#141614] border border-[#E7E5DE] dark:border-[#2C302B]">
                                            <div className="text-[10px] text-[#777B74]">Total Sessions</div>
                                            <div className="text-sm font-semibold text-[#171917] dark:text-[#F4F2EA] flex items-center gap-1 mt-0.5">
                                                <span>🔥 18 logged</span>
                                            </div>
                                            <div className="text-[9px] text-[#777B74] mt-0.5">
                                                Consistency high
                                            </div>
                                        </div>
                                    </div>

                                </motion.div>

                            </div>

                        </div>

                    </div>
                </div>
            </section>

            {/* ========================================================
                SECTION 03: EDITORIAL FEATURE BAR (EXACT REFERENCE BOTTOM)
            ======================================================== */}
            <section id="features" className="border-t border-[#D9D8D0] dark:border-[#343933] py-16 sm:py-20 lg:py-24">
                <div className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16">
                    <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">

                        {/* Left Title Column */}
                        <div className="lg:col-span-4 xl:col-span-4">
                            <div className="flex items-center gap-2 mb-3">
                                <span className="w-5 h-[1.5px] bg-[#777B74]" />
                                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#777B74]">
                                    FEATURES
                                </span>
                            </div>
                            <h2 className="font-serif text-3xl sm:text-4xl lg:text-[42px] leading-[1.08] text-[#171917] dark:text-[#F4F2EA] font-normal">
                                Everything you need for a healthier lifestyle.
                            </h2>
                        </div>

                        {/* Right Three Feature Columns with Thin Dividers */}
                        <div className="lg:col-span-8 xl:col-span-8 grid sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#D9D8D0] dark:divide-[#343933]">
                            
                            {/* Feature 1 */}
                            <div className="py-6 sm:py-0 sm:px-6 lg:px-8 first:sm:pl-0 flex flex-col justify-between h-full group">
                                <div>
                                    <div className="w-10 h-10 rounded-full bg-[#EEF3EC] dark:bg-[#242823] text-[#16563F] dark:text-[#75A88A] flex items-center justify-center mb-5 group-hover:scale-105 transition-transform">
                                        <Camera className="w-5 h-5 stroke-[1.8]" />
                                    </div>
                                    <h3 className="font-sans font-semibold text-lg text-[#171917] dark:text-[#F4F2EA] mb-2.5">
                                        Kinematic Form Tracking
                                    </h3>
                                    <p className="text-sm text-[#565A55] dark:text-[#C6C9C2] leading-relaxed mb-6 font-normal">
                                        Track 33 skeletal landmarks at 30 FPS. Count repetition cadence, depth, and posture in real time directly inside your browser.
                                    </p>
                                </div>
                                <a 
                                    href="#motion-ai"
                                    className="text-xs font-semibold text-[#171917] dark:text-[#F4F2EA] hover:text-[#16563F] dark:hover:text-[#75A88A] inline-flex items-center gap-1.5 transition-colors group-hover:translate-x-1 duration-200"
                                >
                                    <span>Learn more</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </a>
                            </div>

                            {/* Feature 2 */}
                            <div className="py-6 sm:py-0 sm:px-6 lg:px-8 flex flex-col justify-between h-full group">
                                <div>
                                    <div className="w-10 h-10 rounded-full bg-[#EEF3EC] dark:bg-[#242823] text-[#16563F] dark:text-[#75A88A] flex items-center justify-center mb-5 group-hover:scale-105 transition-transform">
                                        <BarChart3 className="w-5 h-5 stroke-[1.8]" />
                                    </div>
                                    <h3 className="font-sans font-semibold text-lg text-[#171917] dark:text-[#F4F2EA] mb-2.5">
                                        Predictive Calorie Math
                                    </h3>
                                    <p className="text-sm text-[#565A55] dark:text-[#C6C9C2] leading-relaxed mb-6 font-normal">
                                        Trained ML models calculate actual metabolic calorie expenditure using work done, session velocity, and biometric profile.
                                    </p>
                                </div>
                                <a 
                                    href="#progress-section"
                                    className="text-xs font-semibold text-[#171917] dark:text-[#F4F2EA] hover:text-[#16563F] dark:hover:text-[#75A88A] inline-flex items-center gap-1.5 transition-colors group-hover:translate-x-1 duration-200"
                                >
                                    <span>Learn more</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </a>
                            </div>

                            {/* Feature 3 */}
                            <div className="py-6 sm:py-0 sm:px-6 lg:px-8 last:sm:pr-0 flex flex-col justify-between h-full group">
                                <div>
                                    <div className="w-10 h-10 rounded-full bg-[#EEF3EC] dark:bg-[#242823] text-[#16563F] dark:text-[#75A88A] flex items-center justify-center mb-5 group-hover:scale-105 transition-transform">
                                        <Target className="w-5 h-5 stroke-[1.8]" />
                                    </div>
                                    <h3 className="font-sans font-semibold text-lg text-[#171917] dark:text-[#F4F2EA] mb-2.5">
                                        AI Coaching & Recovery
                                    </h3>
                                    <p className="text-sm text-[#565A55] dark:text-[#C6C9C2] leading-relaxed mb-6 font-normal">
                                        Get instant joint correction feedback, fatigue warnings, and personalized post-workout recommendations tailored to your goals.
                                    </p>
                                </div>
                                <a 
                                    href="#motion-ai"
                                    className="text-xs font-semibold text-[#171917] dark:text-[#F4F2EA] hover:text-[#16563F] dark:hover:text-[#75A88A] inline-flex items-center gap-1.5 transition-colors group-hover:translate-x-1 duration-200"
                                >
                                    <span>Learn more</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </a>
                            </div>

                        </div>

                    </div>
                </div>
            </section>

            {/* ========================================================
                SECTION 04: MOTION INTELLIGENCE & COMPUTER VISION
            ======================================================== */}
            <section id="motion-ai" className="border-t border-[#D9D8D0] dark:border-[#343933] py-20 sm:py-24 bg-[#FBFAF6] dark:bg-[#1B1E1A]">
                <div className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16">
                    
                    <div className="max-w-3xl mb-14 sm:mb-16">
                        <div className="flex items-center gap-2 mb-3">
                            <span className="w-5 h-[1.5px] bg-[#777B74]" />
                            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#777B74]">
                                MOTION INTELLIGENCE
                            </span>
                        </div>
                        <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl leading-tight text-[#171917] dark:text-[#F4F2EA] font-normal mb-5">
                            Real-time kinematic tracking, designed for precision.
                        </h2>
                        <p className="text-base sm:text-lg text-[#565A55] dark:text-[#C6C9C2] leading-relaxed font-normal">
                            BurnVision uses on-device computer vision to evaluate 33 skeletal landmarks at 30 FPS. Experience form correction without intrusive cloud storage.
                        </p>
                    </div>

                    <div className="grid md:grid-cols-3 gap-6 sm:gap-8">
                        
                        {/* Vision Card 1 */}
                        <div className="p-6 sm:p-8 rounded-2xl bg-[#F7F5EF] dark:bg-[#141614] border border-[#D9D8D0] dark:border-[#343933] flex flex-col justify-between shadow-editorial-soft">
                            <div>
                                <div className="flex items-center justify-between mb-6">
                                    <div className="w-10 h-10 rounded-lg bg-[#EEF3EC] dark:bg-[#242823] text-[#16563F] dark:text-[#75A88A] flex items-center justify-center">
                                        <Camera className="w-5 h-5 stroke-[1.8]" />
                                    </div>
                                    <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-[#DCE7DD] dark:bg-[#2A342B] text-[#16563F] dark:text-[#75A88A] font-semibold">
                                        30 FPS LIVE
                                    </span>
                                </div>
                                <h3 className="font-sans font-semibold text-xl text-[#171917] dark:text-[#F4F2EA] mb-3">
                                    33-Point Pose Detection
                                </h3>
                                <p className="text-sm text-[#565A55] dark:text-[#C6C9C2] leading-relaxed mb-6 font-normal">
                                    Sub-millimeter tracking of knees, hips, elbows, and spinal inclination to ensure textbook repetition biomechanics.
                                </p>
                            </div>
                            <div className="pt-4 border-t border-[#D9D8D0] dark:border-[#343933] flex items-center justify-between text-xs text-[#777B74]">
                                <span>Angle Accuracy</span>
                                <span className="font-semibold text-[#16563F] dark:text-[#75A88A]">99.4%</span>
                            </div>
                        </div>

                        {/* Vision Card 2 */}
                        <div className="p-6 sm:p-8 rounded-2xl bg-[#F7F5EF] dark:bg-[#141614] border border-[#D9D8D0] dark:border-[#343933] flex flex-col justify-between shadow-editorial-soft">
                            <div>
                                <div className="flex items-center justify-between mb-6">
                                    <div className="w-10 h-10 rounded-lg bg-[#EEF3EC] dark:bg-[#242823] text-[#16563F] dark:text-[#75A88A] flex items-center justify-center">
                                        <Shield className="w-5 h-5 stroke-[1.8]" />
                                    </div>
                                    <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-[#DCE7DD] dark:bg-[#2A342B] text-[#16563F] dark:text-[#75A88A] font-semibold">
                                        ZERO RECORDING
                                    </span>
                                </div>
                                <h3 className="font-sans font-semibold text-xl text-[#171917] dark:text-[#F4F2EA] mb-3">
                                    Private Edge Compute
                                </h3>
                                <p className="text-sm text-[#565A55] dark:text-[#C6C9C2] leading-relaxed mb-6 font-normal">
                                    All camera frames are processed directly in your browser. Video feeds never touch cloud servers, preserving 100% user privacy.
                                </p>
                            </div>
                            <div className="pt-4 border-t border-[#D9D8D0] dark:border-[#343933] flex items-center justify-between text-xs text-[#777B74]">
                                <span>Cloud Transfer</span>
                                <span className="font-semibold text-[#16563F] dark:text-[#75A88A]">0.0 KB Video</span>
                            </div>
                        </div>

                        {/* Vision Card 3 */}
                        <div className="p-6 sm:p-8 rounded-2xl bg-[#F7F5EF] dark:bg-[#141614] border border-[#D9D8D0] dark:border-[#343933] flex flex-col justify-between shadow-editorial-soft">
                            <div>
                                <div className="flex items-center justify-between mb-6">
                                    <div className="w-10 h-10 rounded-lg bg-[#EEF3EC] dark:bg-[#242823] text-[#16563F] dark:text-[#75A88A] flex items-center justify-center">
                                        <Activity className="w-5 h-5 stroke-[1.8]" />
                                    </div>
                                    <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-[#DCE7DD] dark:bg-[#2A342B] text-[#16563F] dark:text-[#75A88A] font-semibold">
                                        METABOLIC WORK
                                    </span>
                                </div>
                                <h3 className="font-sans font-semibold text-xl text-[#171917] dark:text-[#F4F2EA] mb-3">
                                    Kinematic Calorie Math
                                </h3>
                                <p className="text-sm text-[#565A55] dark:text-[#C6C9C2] leading-relaxed mb-6 font-normal">
                                    Energy expenditure is calculated using physical work done, acceleration, and repetition tempo rather than coarse generic timers.
                                </p>
                            </div>
                            <div className="pt-4 border-t border-[#D9D8D0] dark:border-[#343933] flex items-center justify-between text-xs text-[#777B74]">
                                <span>Computation Delay</span>
                                <span className="font-semibold text-[#16563F] dark:text-[#75A88A]">&lt; 32 ms</span>
                            </div>
                        </div>

                    </div>

                    <div className="mt-12 text-center">
                        <button
                            onClick={() => navigate('/workout')}
                            className="bg-[#16563F] hover:bg-[#0F4633] text-white font-medium text-sm px-6 py-3 rounded-lg shadow-sm hover:translate-y-[-1px] transition-all inline-flex items-center gap-2"
                        >
                            <span>Test Live Workout Camera</span>
                            <Camera className="w-4 h-4" />
                        </button>
                    </div>

                </div>
            </section>

            {/* ========================================================
                SECTION 05: HOW IT WORKS (THREE EDITORIAL STEPS)
            ======================================================== */}
            <section id="how-it-works" className="border-t border-[#D9D8D0] dark:border-[#343933] py-20 sm:py-24">
                <div className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16">
                    
                    <div className="max-w-2xl mb-14 sm:mb-16">
                        <div className="flex items-center gap-2 mb-3">
                            <span className="w-5 h-[1.5px] bg-[#777B74]" />
                            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#777B74]">
                                THE METHODOLOGY
                            </span>
                        </div>
                        <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl leading-tight text-[#171917] dark:text-[#F4F2EA] font-normal mb-4">
                            Three simple steps to build daily consistency.
                        </h2>
                    </div>

                    <div className="grid md:grid-cols-3 gap-10 lg:gap-14">
                        
                        {/* Step 1 */}
                        <div className="border-t border-[#D9D8D0] dark:border-[#343933] pt-6">
                            <div className="font-serif text-2xl text-[#16563F] dark:text-[#75A88A] mb-3">
                                01.
                            </div>
                            <h3 className="font-sans font-semibold text-xl text-[#171917] dark:text-[#F4F2EA] mb-3">
                                Establish your baseline
                            </h3>
                            <p className="text-sm text-[#565A55] dark:text-[#C6C9C2] leading-relaxed font-normal">
                                Configure your biometric profile, activity lifestyle, and target trajectory in under two minutes without confusing questionnaires.
                            </p>
                        </div>

                        {/* Step 2 */}
                        <div className="border-t border-[#D9D8D0] dark:border-[#343933] pt-6">
                            <div className="font-serif text-2xl text-[#16563F] dark:text-[#75A88A] mb-3">
                                02.
                            </div>
                            <h3 className="font-sans font-semibold text-xl text-[#171917] dark:text-[#F4F2EA] mb-3">
                                Move with camera vision
                            </h3>
                            <p className="text-sm text-[#565A55] dark:text-[#C6C9C2] leading-relaxed font-normal">
                                Step in front of your camera. BurnVision analyzes 33 skeletal landmarks at 30 FPS to count valid reps and audit exercise biomechanics.
                            </p>
                        </div>

                        {/* Step 3 */}
                        <div className="border-t border-[#D9D8D0] dark:border-[#343933] pt-6">
                            <div className="font-serif text-2xl text-[#16563F] dark:text-[#75A88A] mb-3">
                                03.
                            </div>
                            <h3 className="font-sans font-semibold text-xl text-[#171917] dark:text-[#F4F2EA] mb-3">
                                Review precision insights
                            </h3>
                            <p className="text-sm text-[#565A55] dark:text-[#C6C9C2] leading-relaxed font-normal">
                                Receive instant ML calorie expenditure calculations, form quality scores, and AI recommendations on cadence and recovery.
                            </p>
                        </div>

                    </div>

                </div>
            </section>

            {/* ========================================================
                SECTION 06: SEE IT IN ACTION (VIDEO WALKTHROUGH)
            ======================================================== */}
            <section id="demo" className="border-t border-[#D9D8D0] dark:border-[#343933] py-20 sm:py-28 bg-[#FBFAF6] dark:bg-[#1B1E1A]">
                <div id="progress-section" className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16">
                    
                    {/* Centered Editorial Header (Matches Reference Wireframe) */}
                    <div className="max-w-3xl mx-auto text-center mb-10 sm:mb-14">
                        <div className="flex items-center justify-center gap-2.5 mb-3.5">
                            <span className="w-5 h-[1.5px] bg-[#777B74]" />
                            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#777B74]">
                                SEE IT IN ACTION
                            </span>
                            <span className="w-5 h-[1.5px] bg-[#777B74]" />
                        </div>
                        <h2 className="font-serif text-3xl sm:text-4xl lg:text-[44px] leading-tight text-[#171917] dark:text-[#F4F2EA] font-normal mb-4">
                            Experience how BurnVision works
                        </h2>
                        <p className="text-base sm:text-lg text-[#565A55] dark:text-[#C6C9C2] leading-relaxed font-normal max-w-xl mx-auto">
                            See the platform from signup to completing a live workout — on-device skeletal tracking, real-time rep counting, and precision ML calorie math.
                        </p>
                    </div>

                    {/* Centered Video Player Frame */}
                    <div className="max-w-4xl mx-auto">
                        <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-[#111311] border border-[#D9D8D0] dark:border-[#343933] shadow-[0_24px_60px_rgba(23,25,23,0.12)] group">
                            
                            <div className="aspect-video w-full relative flex items-center justify-center bg-black">
                                <video
                                    ref={videoRef}
                                    src="/demo.mp4"
                                    className="w-full h-full object-contain"
                                    playsInline
                                    controls={isVideoPlaying}
                                    onPlay={() => setIsVideoPlaying(true)}
                                    onPause={() => setIsVideoPlaying(false)}
                                    onEnded={() => setIsVideoPlaying(false)}
                                    onLoadedMetadata={(e) => {
                                        const d = e.currentTarget.duration
                                        if (!isNaN(d) && d > 0) {
                                            const m = Math.floor(d / 60)
                                            const s = Math.floor(d % 60)
                                            setVideoDuration(`${m}:${s.toString().padStart(2, '0')} min`)
                                        }
                                    }}
                                />

                                {/* Interactive Video Thumbnail & Play Overlay */}
                                <AnimatePresence>
                                    {!isVideoPlaying && (
                                        <motion.div
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            exit={{ opacity: 0 }}
                                            onClick={() => {
                                                if (videoRef.current) {
                                                    videoRef.current.play()
                                                    setIsVideoPlaying(true)
                                                }
                                            }}
                                            className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/30 flex flex-col items-center justify-center cursor-pointer group/overlay transition-colors"
                                        >
                                            {/* Circular Play Button */}
                                            <div className="w-18 h-18 sm:w-22 sm:h-22 rounded-full bg-[#16563F]/90 group-hover/overlay:bg-[#16563F] group-hover/overlay:scale-108 text-white flex items-center justify-center transition-all duration-300 shadow-[0_12px_40px_rgba(22,86,63,0.5)] border border-[#75A88A]/40 backdrop-blur-sm">
                                                <Play className="w-8 h-8 sm:w-10 sm:h-10 fill-white text-white ml-1 transition-transform group-hover/overlay:scale-110" />
                                            </div>

                                            {/* Subtitle callout */}
                                            <span className="text-xs sm:text-sm font-medium text-white/90 mt-4 tracking-wider uppercase font-mono">
                                                Click to play demo
                                            </span>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>

                        </div>

                        {/* Caption under Video (Matches Reference Wireframe) */}
                        <div className="mt-5 sm:mt-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-xs sm:text-sm text-[#777B74] font-medium">
                            <span className="font-mono text-[#171917] dark:text-[#F4F2EA]">
                                {videoDuration}
                            </span>
                            <span>•</span>
                            <span>Product walkthrough</span>
                            <span>•</span>
                            <span className="text-[#16563F] dark:text-[#75A88A]">
                                33-point on-device pose estimation
                            </span>
                        </div>
                    </div>

                </div>
            </section>

            {/* ========================================================
                SECTION 07: CLOSING CALL TO ACTION (UI.md SECTION 29)
            ======================================================== */}
            <section className="border-t border-[#D9D8D0] dark:border-[#343933] py-20 sm:py-28 text-center">
                <div className="max-w-3xl mx-auto px-6">
                    <h2 className="font-serif text-4xl sm:text-5xl lg:text-[56px] leading-[1.05] text-[#171917] dark:text-[#F4F2EA] font-normal mb-6">
                        Ready to build a healthier routine?
                    </h2>
                    <p className="text-base sm:text-xl text-[#565A55] dark:text-[#C6C9C2] max-w-xl mx-auto mb-10 leading-relaxed font-normal">
                        Track your movement. Perfect your form. Maximize your burn.
                    </p>
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                        <button
                            onClick={() => navigate(user ? '/dashboard' : '/register')}
                            className="w-full sm:w-auto bg-[#16563F] hover:bg-[#0F4633] text-white font-medium text-base px-8 py-4 rounded-lg shadow-sm hover:translate-y-[-1px] transition-all inline-flex items-center justify-center gap-2"
                        >
                            <span>{user ? 'Go to Dashboard' : 'Get Started'}</span>
                            <ArrowRight className="w-4 h-4" />
                        </button>
                    </div>
                    <p className="text-xs text-[#777B74] mt-5">
                        Free during beta • No credit card required • Private on-device tracking
                    </p>
                </div>
            </section>

            {/* ========================================================
                SECTION 08: QUIET EDITORIAL FOOTER (UI.md SECTION 30)
            ======================================================== */}
            <footer className="border-t border-[#D9D8D0] dark:border-[#343933] py-14 sm:py-16 bg-[#FBFAF6] dark:bg-[#1B1E1A]">
                <div className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16">
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-8 lg:gap-12 mb-12">
                        
                        {/* Brand Column */}
                        <div className="col-span-2">
                            <div className="flex items-center gap-2.5 mb-3">
                                <img
                                    src="/grey_logo.png"
                                    alt="BurnVision"
                                    className="h-7 w-auto object-contain block dark:hidden shrink-0"
                                />
                                <img
                                    src="/light_logo.png"
                                    alt="BurnVision"
                                    className="h-7 w-auto object-contain hidden dark:block shrink-0"
                                />
                                <span className="font-serif text-2xl tracking-tight text-[#171917] dark:text-[#F4F2EA] font-normal">
                                    BurnVision
                                </span>
                            </div>
                            <p className="text-xs text-[#777B74] max-w-xs leading-relaxed font-normal">
                                Editorial health, calorie tracking, and motion intelligence. Built for long-term consistency.
                            </p>
                        </div>

                        {/* Product Column */}
                        <div>
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#171917] dark:text-[#F4F2EA] mb-4">
                                Product
                            </h4>
                            <ul className="space-y-2.5 text-xs text-[#565A55] dark:text-[#C6C9C2]">
                                <li><a href="#features" className="hover:text-[#16563F] dark:hover:text-[#75A88A] transition-colors">Features</a></li>
                                <li><a href="#motion-ai" className="hover:text-[#16563F] dark:hover:text-[#75A88A] transition-colors">Motion AI</a></li>
                                <li><a href="#demo" className="hover:text-[#16563F] dark:hover:text-[#75A88A] transition-colors">Demo Video</a></li>
                                <li><button onClick={() => navigate('/workout')} className="hover:text-[#16563F] dark:hover:text-[#75A88A] transition-colors">Live Workout</button></li>
                            </ul>
                        </div>

                        {/* Company Column */}
                        <div>
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#171917] dark:text-[#F4F2EA] mb-4">
                                Company
                            </h4>
                            <ul className="space-y-2.5 text-xs text-[#565A55] dark:text-[#C6C9C2]">
                                <li><a href="#how-it-works" className="hover:text-[#16563F] dark:hover:text-[#75A88A] transition-colors">Methodology</a></li>
                                <li><a href="#progress-section" className="hover:text-[#16563F] dark:hover:text-[#75A88A] transition-colors">Science</a></li>
                                <li><span className="text-[#777B74]">Careers</span></li>
                                <li><span className="text-[#777B74]">Press Kit</span></li>
                            </ul>
                        </div>

                        {/* Legal Column */}
                        <div>
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#171917] dark:text-[#F4F2EA] mb-4">
                                Legal
                            </h4>
                            <ul className="space-y-2.5 text-xs text-[#565A55] dark:text-[#C6C9C2]">
                                <li><span className="hover:text-[#16563F] cursor-pointer">Privacy Policy</span></li>
                                <li><span className="hover:text-[#16563F] cursor-pointer">Terms of Service</span></li>
                                <li><span className="hover:text-[#16563F] cursor-pointer">Security Protocol</span></li>
                                <li><span className="hover:text-[#16563F] cursor-pointer">Cookie Preferences</span></li>
                            </ul>
                        </div>

                    </div>

                    <div className="pt-8 border-t border-[#D9D8D0] dark:border-[#343933] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#777B74]">
                        <div>
                            © 2026 BurnVision. All rights reserved.
                        </div>
                        <div className="flex items-center gap-6">
                            <span>Private by design</span>
                            <span>•</span>
                            <span>On-device kinematics</span>
                        </div>
                    </div>
                </div>
            </footer>

            {/* ========================================================
                WATCH DEMO INTERACTIVE MODAL
            ======================================================== */}
            <AnimatePresence>
                {isDemoOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-sm"
                        onClick={() => setIsDemoOpen(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            onClick={(e) => e.stopPropagation()}
                            className="w-full max-w-2xl bg-[#FBFAF6] dark:bg-[#1B1E1A] rounded-2xl border border-[#D9D8D0] dark:border-[#343933] p-6 sm:p-8 shadow-2xl relative"
                        >
                            <button
                                onClick={() => setIsDemoOpen(false)}
                                className="absolute top-4 right-4 w-8 h-8 rounded-full border border-[#D9D8D0] dark:border-[#343933] flex items-center justify-center text-[#777B74] hover:text-[#171917] dark:hover:text-[#F4F2EA]"
                            >
                                <X className="w-4 h-4" />
                            </button>

                            <div className="flex items-center gap-2 mb-2">
                                <span className="w-4 h-[1.5px] bg-[#16563F] dark:bg-[#75A88A]" />
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#16563F] dark:text-[#75A88A]">
                                    BurnVision Interactive Preview
                                </span>
                            </div>

                            <h3 className="font-serif text-2xl text-[#171917] dark:text-[#F4F2EA] mb-4">
                                Experience Live Motion Analysis
                            </h3>

                            <div className="aspect-video w-full rounded-xl bg-black relative overflow-hidden mb-5 border border-[#2B2F2A] shadow-inner">
                                <video
                                    ref={modalVideoRef}
                                    src="/demo.mp4"
                                    controls
                                    autoPlay
                                    playsInline
                                    className="w-full h-full object-contain"
                                />
                            </div>

                            <div className="flex items-center justify-between text-xs text-[#777B74]">
                                <span>Edge ML • 30 FPS • Privacy First</span>
                                <button
                                    onClick={() => setIsDemoOpen(false)}
                                    className="font-medium text-[#171917] dark:text-[#F4F2EA] hover:underline"
                                >
                                    Close Preview
                                </button>
                            </div>

                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

        </div>
    )
}
