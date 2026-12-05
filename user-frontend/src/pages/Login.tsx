import { useState, FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { ThemeToggle } from '../components/ui/ThemeToggle'
import { motion } from 'framer-motion'
import { Mail, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react'

export default function Login(): JSX.Element {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const { login } = useAuth()
    const navigate = useNavigate()

    const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
        e.preventDefault()
        setLoading(true)
        setError('')

        const result = await login(email, password)

        if (result.success) {
            navigate('/dashboard')
        } else {
            setError(result.error || 'Login failed')
        }

        setLoading(false)
    }

    return (
        <div className="min-h-screen w-full flex flex-col justify-center items-center p-4 sm:p-6 lg:p-8 bg-[#F7F5EF] dark:bg-[#141614] selection:bg-[#DCE7DD] selection:text-[#16563F] font-sans relative overflow-x-hidden transition-colors duration-300">

            {/* Top Bar: Brand Logo at TOP LEFT, ThemeToggle at Top-Right */}
            <header className="absolute top-0 left-0 right-0 px-6 sm:px-10 py-5 flex items-center justify-between z-20">
                <Link to="/" className="inline-flex items-center gap-2.5 group">
                    <img
                        src="/grey_logo.png"
                        alt="BurnVision"
                        className="h-8 w-auto object-contain block dark:hidden shrink-0 transition-transform duration-200 group-hover:scale-105"
                    />
                    <img
                        src="/light_logo.png"
                        alt="BurnVision"
                        className="h-8 w-auto object-contain hidden dark:block shrink-0 transition-transform duration-200 group-hover:scale-105"
                    />
                    <span className="font-serif text-2xl tracking-tight text-[#171917] dark:text-[#F4F2EA] font-normal group-hover:text-[#16563F] dark:group-hover:text-[#75A88A] transition-colors">
                        BurnVision
                    </span>
                </Link>

                <div className="flex items-center gap-3.5">
                    <ThemeToggle />
                </div>
            </header>

            {/* Centered Form Card */}
            <div className="w-full max-w-[440px] bg-[#FBFAF6] dark:bg-[#1B1E1A] rounded-2xl p-6 sm:p-8 shadow-editorial-float border border-[#D9D8D0] dark:border-[#343933] relative z-10 transition-all">
                
                {/* Form Heading */}
                <div className="mb-6">
                    <h2 className="font-serif text-3xl font-normal tracking-tight text-[#171917] dark:text-[#F4F2EA] leading-tight">
                        Welcome Back
                    </h2>
                    <p className="text-sm text-[#565A55] dark:text-[#C6C9C2] mt-1.5 font-normal">
                        Sign in to your BurnVision account to continue.
                    </p>
                </div>

                {/* Error Banner */}
                {error && (
                    <motion.div 
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="p-3 mb-5 rounded-lg bg-[#F2E4E1] border border-[#9A3D34]/30 text-[#9A3D34] text-xs flex items-start gap-2"
                    >
                        <span className="w-1.5 h-1.5 rounded-full bg-[#9A3D34] mt-1 shrink-0" />
                        <span>{error}</span>
                    </motion.div>
                )}

                {/* Login Form */}
                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Email Input */}
                    <div className="space-y-1.5">
                        <label htmlFor="email" className="text-xs font-semibold uppercase tracking-wider text-[#777B74]">
                            Email Address
                        </label>
                        <div className="relative">
                            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#777B74]" />
                            <input
                                id="email"
                                type="email"
                                required
                                placeholder="you@example.com"
                                value={email}
                                onChange={(e) => {
                                    setEmail(e.target.value)
                                    if (error) setError('')
                                }}
                                className="w-full h-11 rounded-lg border border-[#D9D8D0] dark:border-[#343933] bg-white dark:bg-[#141614] text-[#171917] dark:text-[#F4F2EA] pl-10 pr-4 text-sm placeholder:text-[#777B74] focus:outline-none focus:border-[#16563F] focus:ring-1 focus:ring-[#16563F] transition-all"
                            />
                        </div>
                    </div>

                    {/* Password Input */}
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <label htmlFor="password" className="text-xs font-semibold uppercase tracking-wider text-[#777B74]">
                                Password
                            </label>
                        </div>
                        <div className="relative">
                            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#777B74]" />
                            <input
                                id="password"
                                type={showPassword ? 'text' : 'password'}
                                required
                                placeholder="••••••••"
                                value={password}
                                onChange={(e) => {
                                    setPassword(e.target.value)
                                    if (error) setError('')
                                }}
                                className="w-full h-11 rounded-lg border border-[#D9D8D0] dark:border-[#343933] bg-white dark:bg-[#141614] text-[#171917] dark:text-[#F4F2EA] pl-10 pr-10 text-sm placeholder:text-[#777B74] focus:outline-none focus:border-[#16563F] focus:ring-1 focus:ring-[#16563F] transition-all"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#777B74] hover:text-[#171917] dark:hover:text-[#F4F2EA] transition-colors p-1"
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                            >
                                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                        </div>
                    </div>

                    {/* Submit Button */}
                    <div className="pt-2">
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full h-11 rounded-lg font-medium text-white bg-[#16563F] hover:bg-[#0F4633] transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer shadow-sm hover:translate-y-[-1px] disabled:opacity-75 disabled:cursor-not-allowed"
                        >
                            {loading ? (
                                <div className="flex items-center gap-2">
                                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                    <span>Signing in...</span>
                                </div>
                            ) : (
                                <>
                                    <span>Sign In</span>
                                    <ArrowRight className="w-4 h-4" />
                                </>
                            )}
                        </button>
                    </div>
                </form>

                {/* Footer: Don't have an account? Sign up */}
                <div className="mt-6 pt-4 border-t border-[#D9D8D0] dark:border-[#343933] text-center text-xs text-[#777B74]">
                    Don't have an account?{' '}
                    <Link to="/register" className="text-[#16563F] dark:text-[#75A88A] hover:underline font-semibold">
                        Sign up
                    </Link>
                </div>
            </div>
        </div>
    )
}
