import { useState, FormEvent, ChangeEvent, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { AuthShell } from '../components/AuthShell'
import { motion, AnimatePresence } from 'framer-motion'
import {
    Mail,
    Lock,
    User,
    Calendar,
    Ruler,
    Scale,
    Eye,
    EyeOff,
    ArrowRight,
    ArrowLeft,
    Check,
    Sparkles,
    Flame,
    Award,
    ChevronDown,
    HelpCircle
} from 'lucide-react'
import type { RegisterData } from '../types'

export default function Register(): JSX.Element {
    const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1)
    const [formData, setFormData] = useState<RegisterData>({
        email: '',
        password: '',
        name: '',
        age: undefined,
        gender: undefined,
        height: undefined,
        weight: undefined,
        fitness_level: 'beginner'
    })
    const [confirmPassword, setConfirmPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [showConfirmPassword, setShowConfirmPassword] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [step1Errors, setStep1Errors] = useState<{ name?: string; email?: string; password?: string; confirmPassword?: string }>({})

    const { register } = useAuth()
    const navigate = useNavigate()

    const handleChange = (e: ChangeEvent<HTMLInputElement>): void => {
        const { name, value, type } = e.target
        setFormData(prev => ({
            ...prev,
            [name]: type === 'number' ? (value ? parseFloat(value) : undefined) : value
        }))
        // Clear error as user types
        if (step1Errors[name as keyof typeof step1Errors]) {
            setStep1Errors(prev => ({ ...prev, [name]: undefined }))
        }
        if (error) setError('')
    }

    // Password strength computation (0 - 4)
    const passwordStrength = useMemo(() => {
        const p = formData.password || ''
        if (!p) return 0
        let score = 0
        if (p.length >= 6) score += 1
        if (p.length >= 10) score += 1
        if (/[0-9]|[^A-Za-z0-9]/.test(p)) score += 1
        if (/[A-Z]/.test(p) && /[a-z]/.test(p)) score += 1
        return score
    }, [formData.password])

    const strengthLabel = useMemo(() => {
        switch (passwordStrength) {
            case 1: return { text: 'Weak', color: 'bg-rose-500', textColor: 'text-rose-600 dark:text-rose-400' }
            case 2: return { text: 'Fair', color: 'bg-amber-500', textColor: 'text-amber-600 dark:text-amber-400' }
            case 3: return { text: 'Good', color: 'bg-primary', textColor: 'text-accent-foreground dark:text-accent-foreground' }
            case 4: return { text: 'Strong', color: 'bg-emerald-500', textColor: 'text-emerald-600 dark:text-emerald-400' }
            default: return { text: 'Too short', color: 'bg-secondary', textColor: 'text-muted-foreground' }
        }
    }, [passwordStrength])

    // Validate Step 1 before proceeding
    const handleNextStep1 = () => {
        const errors: { name?: string; email?: string; password?: string; confirmPassword?: string } = {}
        if (!formData.name.trim()) {
            errors.name = 'Please enter your full name'
        }
        if (!formData.email.trim()) {
            errors.email = 'Please enter your email'
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
            errors.email = 'Please enter a valid email address'
        }
        if (!formData.password) {
            errors.password = 'Password is required'
        } else if (formData.password.length < 6) {
            errors.password = 'Password must be at least 6 characters'
        }
        if (formData.password !== confirmPassword) {
            errors.confirmPassword = 'Passwords do not match'
        }

        if (Object.keys(errors).length > 0) {
            setStep1Errors(errors)
            return
        }

        setStep1Errors({})
        setError('')
        setCurrentStep(2)
    }

    // Step 2 Proceed to Step 3
    const handleNextStep2 = () => {
        setError('')
        setCurrentStep(3)
    }

    // Final Submission on Step 3
    const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
        e.preventDefault()
        setError('')

        if (formData.password !== confirmPassword) {
            setError('Passwords do not match')
            setCurrentStep(1)
            return
        }

        if (formData.password.length < 6) {
            setError('Password must be at least 6 characters')
            setCurrentStep(1)
            return
        }

        setLoading(true)
        const result = await register(formData)

        if (result.success) {
            navigate('/dashboard')
        } else {
            setError(result.error || 'Registration failed. Please check your details.')
        }

        setLoading(false)
    }

    return (
        <AuthShell>

            {/* Card Header: Step label & Progress Bar */}
            <div className="mb-6">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-primary mb-2">
                    <span>Step {currentStep} of 3</span>
                    <span className="text-muted-foreground font-medium normal-case tracking-normal">
                        {currentStep === 1 && 'Account details'}
                        {currentStep === 2 && 'Body measurements'}
                        {currentStep === 3 && 'Fitness experience'}
                    </span>
                </div>

                {/* Progress Bar */}
                <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                    <motion.div
                        className="h-full bg-primary rounded-full"
                        initial={false}
                        animate={{
                            width: currentStep === 1 ? '33.33%' : currentStep === 2 ? '66.66%' : '100%'
                        }}
                        transition={{ duration: 0.35, ease: 'easeInOut' }}
                    />
                </div>
            </div>

            {/* Form Heading */}
            <div className="mb-6">
                <h1 className="app-page-title text-4xl font-semibold tracking-[-0.06em] text-foreground leading-tight">
                    Create an account
                </h1>
                <p className="text-sm text-muted-foreground mt-1.5 font-normal">
                    {currentStep === 1 && 'Set up your BurnVision account.'}
                    {currentStep === 2 && 'Enter the measurements used for your workout estimates.'}
                    {currentStep === 3 && 'Choose a fitness level that reflects your current routine.'}
                </p>
            </div>

            {/* Backend / Global Error Banner */}
            {error && (
                <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-3.5 mb-5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-rose-600 dark:text-rose-400 text-sm flex items-start gap-2.5"
                >
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 shrink-0" />
                    <span>{error}</span>
                </motion.div>
            )}

            {/* Step Form Container */}
            <form onSubmit={handleSubmit} className="space-y-5">
                <AnimatePresence mode="wait">
                    {/* ========================================================
                        STEP 1: ACCOUNT (Name, Email, Password, Confirm Password)
                       ======================================================== */}
                    {currentStep === 1 && (
                        <motion.div
                            key="step1"
                            initial={{ opacity: 0, x: 16 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -16 }}
                            transition={{ duration: 0.22 }}
                            className="space-y-4"
                        >
                            {/* Full Name */}
                            <div className="space-y-1.5">
                                <label htmlFor="name" className="text-xs font-semibold uppercase tracking-wider text-foreground">
                                    Full Name
                                </label>
                                <div className="relative">
                                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                    <input
                                        id="name"
                                        name="name"
                                        type="text"
                                        required
                                        placeholder="Ram"
                                        value={formData.name}
                                        onChange={handleChange}
                                        className={`w-full h-[50px] rounded-sm border ${
                                            step1Errors.name ? 'border-rose-500 ring-1 ring-rose-500' : 'border-input'
                                        } bg-card text-foreground pl-11 pr-4 text-sm placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all`}
                                    />
                                </div>
                                {step1Errors.name && (
                                    <p className="text-xs text-rose-500 mt-1">{step1Errors.name}</p>
                                )}
                            </div>

                            {/* Email */}
                            <div className="space-y-1.5">
                                <label htmlFor="email" className="text-xs font-semibold uppercase tracking-wider text-foreground">
                                    Email Address
                                </label>
                                <div className="relative">
                                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                    <input
                                        id="email"
                                        name="email"
                                        type="email"
                                        required
                                        placeholder="burnvision@gmail.com"
                                        value={formData.email}
                                        onChange={handleChange}
                                        className={`w-full h-[50px] rounded-sm border ${
                                            step1Errors.email ? 'border-rose-500 ring-1 ring-rose-500' : 'border-input'
                                        } bg-card text-foreground pl-11 pr-4 text-sm placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all`}
                                    />
                                </div>
                                {step1Errors.email && (
                                    <p className="text-xs text-rose-500 mt-1">{step1Errors.email}</p>
                                )}
                            </div>

                            {/* Password + Strength Meter */}
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <label htmlFor="password" className="text-xs font-semibold uppercase tracking-wider text-foreground">
                                        Password
                                    </label>
                                    {formData.password && (
                                        <span className={`text-xs font-semibold ${strengthLabel.textColor}`}>
                                            {strengthLabel.text}
                                        </span>
                                    )}
                                </div>
                                <div className="relative">
                                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                    <input
                                        id="password"
                                        name="password"
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        placeholder="At least 6 characters"
                                        value={formData.password}
                                        onChange={handleChange}
                                        className={`w-full h-[50px] rounded-sm border ${
                                            step1Errors.password ? 'border-rose-500 ring-1 ring-rose-500' : 'border-input'
                                        } bg-card text-foreground pl-11 pr-11 text-sm placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all`}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-1"
                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                    >
                                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>

                                {/* Password Strength Meter Bar */}
                                {formData.password && (
                                    <div className="pt-1 space-y-1">
                                        <div className="grid grid-cols-4 gap-1.5">
                                            {[1, 2, 3, 4].map(idx => (
                                                <div
                                                    key={idx}
                                                    className={`h-1 rounded-full transition-colors duration-300 ${
                                                        passwordStrength >= idx
                                                            ? strengthLabel.color
                                                            : 'bg-secondary'
                                                    }`}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                )}
                                {step1Errors.password && (
                                    <p className="text-xs text-rose-500 mt-1">{step1Errors.password}</p>
                                )}
                            </div>

                            {/* Confirm Password */}
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <label htmlFor="confirmPassword" className="text-xs font-semibold uppercase tracking-wider text-foreground">
                                        Confirm Password
                                    </label>
                                    {confirmPassword && (
                                        <span className={`text-xs font-medium ${
                                            formData.password === confirmPassword ? 'text-emerald-600 dark:text-emerald-400 flex items-center gap-1' : 'text-rose-500'
                                        }`}>
                                            {formData.password === confirmPassword ? (
                                                <>
                                                    <Check className="w-3 h-3 stroke-[3]" /> Passwords match
                                                </>
                                            ) : (
                                                'Passwords do not match'
                                            )}
                                        </span>
                                    )}
                                </div>
                                <div className="relative">
                                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                    <input
                                        id="confirmPassword"
                                        type={showConfirmPassword ? 'text' : 'password'}
                                        required
                                        placeholder="Repeat password"
                                        value={confirmPassword}
                                        onChange={(e) => {
                                            setConfirmPassword(e.target.value)
                                            if (step1Errors.confirmPassword) {
                                                setStep1Errors(prev => ({ ...prev, confirmPassword: undefined }))
                                            }
                                        }}
                                        className={`w-full h-[50px] rounded-sm border ${
                                            step1Errors.confirmPassword ? 'border-rose-500 ring-1 ring-rose-500' : 'border-input'
                                        } bg-card text-foreground pl-11 pr-11 text-sm placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all`}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-1"
                                        aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                                    >
                                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                                {step1Errors.confirmPassword && (
                                    <p className="text-xs text-rose-500 mt-1">{step1Errors.confirmPassword}</p>
                                )}
                            </div>

                            {/* Step 1 Continue Button */}
                            <div className="pt-2">
                                <button
                                    type="button"
                                    onClick={handleNextStep1}
                                    className="group relative w-full h-[50px] rounded-sm font-semibold text-primary-foreground bg-primary hover:bg-primary/90 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer"
                                >
                                    <span>Continue</span>
                                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                                </button>
                            </div>
                        </motion.div>
                    )}

                    {/* ========================================================
                        STEP 2: BODY STATS (2x2 Grid: Age, Gender, Height, Weight)
                       ======================================================== */}
                    {currentStep === 2 && (
                        <motion.div
                            key="step2"
                            initial={{ opacity: 0, x: 16 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -16 }}
                            transition={{ duration: 0.22 }}
                            className="space-y-4"
                        >
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                                {/* Age */}
                                <div className="space-y-1.5">
                                    <label htmlFor="age" className="text-xs font-semibold uppercase tracking-wider text-foreground">
                                        Age
                                    </label>
                                    <div className="relative">
                                        <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                        <input
                                            id="age"
                                            name="age"
                                            type="number"
                                            min="10"
                                            max="120"
                                            placeholder="25"
                                            value={formData.age || ''}
                                            onChange={handleChange}
                                            className="w-full h-[50px] rounded-sm border border-input bg-card text-foreground pl-10 pr-12 text-sm placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
                                        />
                                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground bg-secondary px-2 py-0.5 rounded">
                                            yrs
                                        </span>
                                    </div>
                                </div>

                                {/* Gender */}
                                <div className="space-y-1.5">
                                    <label htmlFor="gender" className="text-xs font-semibold uppercase tracking-wider text-foreground">
                                        Gender
                                    </label>
                                    <div className="relative">
                                        <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                                        <select
                                            id="gender"
                                            name="gender"
                                            value={formData.gender || ''}
                                            onChange={(e) => setFormData(prev => ({ ...prev, gender: e.target.value || undefined }))}
                                            className="w-full h-[50px] rounded-sm border border-input bg-card text-foreground pl-10 pr-9 text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all appearance-none cursor-pointer"
                                        >
                                            <option value="" disabled>Select</option>
                                            <option value="male">Male</option>
                                            <option value="female">Female</option>
                                            <option value="other">Other</option>
                                        </select>
                                        <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                                    </div>
                                </div>

                                {/* Height with 'cm' Suffix */}
                                <div className="space-y-1.5">
                                    <label htmlFor="height" className="text-xs font-semibold uppercase tracking-wider text-foreground">
                                        Height
                                    </label>
                                    <div className="relative">
                                        <Ruler className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                        <input
                                            id="height"
                                            name="height"
                                            type="number"
                                            min="100"
                                            max="250"
                                            placeholder="175"
                                            value={formData.height || ''}
                                            onChange={handleChange}
                                            className="w-full h-[50px] rounded-sm border border-input bg-card text-foreground pl-10 pr-12 text-sm placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
                                        />
                                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground bg-secondary px-2 py-0.5 rounded">
                                            cm
                                        </span>
                                    </div>
                                </div>

                                {/* Weight with 'kg' Suffix */}
                                <div className="space-y-1.5">
                                    <label htmlFor="weight" className="text-xs font-semibold uppercase tracking-wider text-foreground">
                                        Weight
                                    </label>
                                    <div className="relative">
                                        <Scale className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                        <input
                                            id="weight"
                                            name="weight"
                                            type="number"
                                            min="30"
                                            max="300"
                                            placeholder="70"
                                            value={formData.weight || ''}
                                            onChange={handleChange}
                                            className="w-full h-[50px] rounded-sm border border-input bg-card text-foreground pl-10 pr-12 text-sm placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
                                        />
                                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground bg-secondary px-2 py-0.5 rounded">
                                            kg
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <p className="text-xs text-muted-foreground leading-relaxed pt-1">
                                These values calibrate metabolic rate (BMR) and joint kinematic load formulas. You can change these anytime in your profile.
                            </p>

                            {/* Step 2 Back & Continue Buttons */}
                            <div className="pt-2 flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => setCurrentStep(1)}
                                    className="h-[50px] px-5 rounded-sm font-semibold text-foreground bg-secondary hover:bg-muted border border-input transition-colors flex items-center gap-1.5 cursor-pointer"
                                >
                                    <ArrowLeft className="w-4 h-4" />
                                    <span>Back</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={handleNextStep2}
                                    className="flex-1 group relative h-[50px] rounded-sm font-semibold text-primary-foreground bg-primary hover:bg-primary/90 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer"
                                >
                                    <span>Continue</span>
                                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                                </button>
                            </div>
                        </motion.div>
                    )}

                    {/* ========================================================
                        STEP 3: FITNESS LEVEL (3 Selectable Cards) & SUBMISSION
                       ======================================================== */}
                    {currentStep === 3 && (
                        <motion.div
                            key="step3"
                            initial={{ opacity: 0, x: 16 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -16 }}
                            transition={{ duration: 0.22 }}
                            className="space-y-4"
                        >
                            <div className="space-y-2.5">
                                <label className="text-xs font-semibold uppercase tracking-wider text-foreground">
                                    Select Your Fitness Level
                                </label>

                                {/* 3 Selectable Cards for Beginner, Intermediate, Advanced */}
                                <div className="space-y-2.5">
                                    {[
                                        {
                                            id: 'beginner',
                                            title: 'Beginner',
                                            desc: 'Starting fitness journey or returning after a break (0–1 workouts/wk)',
                                            icon: Sparkles,
                                            iconColor: 'text-amber-500 bg-amber-500/10'
                                        },
                                        {
                                            id: 'intermediate',
                                            title: 'Intermediate',
                                            desc: 'Consistently active with good baseline endurance (2–4 workouts/wk)',
                                            icon: Flame,
                                            iconColor: 'text-accent-foreground bg-primary/10'
                                        },
                                        {
                                            id: 'advanced',
                                            title: 'Advanced',
                                            desc: 'High performance or experienced athletic routines (5+ workouts/wk)',
                                            icon: Award,
                                            iconColor: 'text-accent-foreground bg-primary/10'
                                        }
                                    ].map((level) => {
                                        const isSelected = (formData.fitness_level || 'beginner') === level.id
                                        const IconComp = level.icon
                                        return (
                                            <div
                                                key={level.id}
                                                onClick={() => setFormData(prev => ({ ...prev, fitness_level: level.id }))}
                                                className={`w-full p-3.5 sm:p-4 rounded-lg border-2 transition-all cursor-pointer flex items-center justify-between gap-3 text-left ${
                                                    isSelected
                                                        ? 'border-primary bg-accent'
                                                        : 'border-input hover:border-primary bg-card'
                                                }`}
                                            >
                                                <div className="flex items-center gap-3.5">
                                                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${level.iconColor}`}>
                                                        <IconComp className="w-5 h-5" />
                                                    </div>
                                                    <div>
                                                        <h4 className="text-sm font-semibold text-foreground">
                                                            {level.title}
                                                        </h4>
                                                        <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                                                            {level.desc}
                                                        </p>
                                                    </div>
                                                </div>

                                                {/* Radio Selection Indicator */}
                                                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                                                    isSelected
                                                        ? 'border-primary bg-primary text-primary-foreground'
                                                        : 'border-input bg-transparent'
                                                }`}>
                                                    {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>

                            {/* Terms Note */}
                            <p className="text-xs text-center text-muted-foreground pt-2">
                                By creating an account, you agree to our{' '}
                                <a href="#terms" onClick={(e) => e.preventDefault()} className="text-primary hover:underline font-semibold">
                                    Terms of Service
                                </a>{' '}
                                and{' '}
                                <a href="#privacy" onClick={(e) => e.preventDefault()} className="text-primary hover:underline font-semibold">
                                    Privacy Policy
                                </a>.
                            </p>

                            {/* Navigation & Submit Button */}
                            <div className="pt-1 flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => setCurrentStep(2)}
                                    className="h-[50px] px-5 rounded-sm font-semibold text-foreground bg-secondary hover:bg-muted border border-input transition-colors flex items-center gap-1.5 cursor-pointer"
                                >
                                    <ArrowLeft className="w-4 h-4" />
                                    <span>Back</span>
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="flex-1 group relative h-[50px] rounded-sm font-semibold text-primary-foreground bg-primary hover:bg-primary/90 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed disabled:transform-none"
                                >
                                    {loading ? (
                                        <div className="flex items-center gap-2">
                                            <div className="w-4 h-4 border-2 border-white dark:border-primary-foreground border-t-transparent rounded-full animate-spin" />
                                            <span>Creating account...</span>
                                        </div>
                                    ) : (
                                        <>
                                            <span>Create Account</span>
                                            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                                        </>
                                    )}
                                </button>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </form>

            {/* Footer: Already have an account? Sign in */}
            <div className="mt-8 pt-5 border-t border-border text-center text-sm text-muted-foreground">
                Already have an account?{' '}
                <Link to="/login" className="text-primary hover:underline font-bold">
                    Sign in
                </Link>
            </div>
        </AuthShell>
    )
}
