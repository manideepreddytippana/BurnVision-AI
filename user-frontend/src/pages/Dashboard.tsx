import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ArrowRight, BarChart3, Camera, Flame, Target, Users } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { useAuth } from '../contexts/AuthContext'
import { WORKOUT_EXERCISES, type ExerciseId } from '../lib/exerciseTracking'
import api from '../services/api'

interface DashboardStats {
    total_calories?: number
    total_sessions?: number
    total_reps?: number
    avg_form_score?: number | null
}

interface RecentSession {
    id: number
    session_date: string
    total_calories: number
    total_reps: number
    active_minutes: number
    exercises_done: string
}

interface TrendData {
    date: string
    calories: number
}

function workoutName(value: string) {
    return value?.split(',').map((id) => id.trim()).filter((id) => id && id !== 'none')
        .map((id) => WORKOUT_EXERCISES[id as ExerciseId]?.label ?? id.replace(/_/g, ' ')).join(', ') || 'Workout'
}

export default function Dashboard(): JSX.Element {
    const { user } = useAuth()
    const [loading, setLoading] = useState(true)
    const [partialError, setPartialError] = useState(false)
    const [stats, setStats] = useState<DashboardStats>()
    const [recentSessions, setRecentSessions] = useState<RecentSession[]>([])
    const [chartData, setChartData] = useState<TrendData[]>([])

    useEffect(() => {
        let stopped = false
        void Promise.allSettled([
            api.get<{ statistics: DashboardStats }>('/workout/statistics'),
            api.get<{ sessions: RecentSession[] }>('/workout/sessions?limit=5'),
            api.get<{ trends: TrendData[] }>('/workout/trends/calories?days=7'),
        ]).then(([overview, sessions, trend]) => {
            if (stopped) return
            if (overview.status === 'fulfilled') setStats(overview.value.data.statistics ?? {})
            if (sessions.status === 'fulfilled') setRecentSessions(sessions.value.data.sessions ?? [])
            if (trend.status === 'fulfilled') setChartData(trend.value.data.trends ?? [])
            setPartialError([overview, sessions, trend].some((result) => result.status === 'rejected'))
            setLoading(false)
        })
        return () => { stopped = true }
    }, [])

    const firstName = user?.name?.trim().split(/\s+/)[0]
    const formScore = stats?.avg_form_score != null ? `${Math.round(stats.avg_form_score)}%` : '—'
    const metrics = [
        { label: 'Workouts', value: stats ? (stats.total_sessions ?? 0).toLocaleString() : '—', icon: Activity },
        { label: 'Completed reps', value: stats ? (stats.total_reps ?? 0).toLocaleString() : '—', icon: Target },
        { label: 'Estimated calories', value: stats ? `${Math.round(stats.total_calories ?? 0).toLocaleString()} kcal` : '—', icon: Flame },
        { label: 'Observed alignment', value: formScore, icon: BarChart3 },
    ]

    return (
        <div className="space-y-5 sm:space-y-6">
            <header>
                <h1 className="app-page-title text-3xl font-semibold tracking-[-0.065em] sm:text-[2.75rem] sm:leading-tight">Your training</h1>
                {firstName && <p className="mt-1 text-muted-foreground">Welcome back, {firstName}.</p>}
            </header>

            <section className="relative isolate min-h-[215px] overflow-hidden rounded-lg bg-[#22291e] text-white">
                <img src="/editorial/workout-studio.webp" alt="" className="absolute inset-0 -z-10 hidden h-full w-full object-cover object-[60%_20%] sm:block" />
                <div className="max-w-[28rem] px-5 py-6 sm:px-7 sm:py-8">
                    <h2 className="text-3xl font-semibold leading-tight tracking-[-0.055em] sm:text-4xl">Live Workout</h2>
                    <p className="mt-2 max-w-[19rem] text-sm leading-relaxed text-[#d5dbcd] sm:text-base">Track your reps and get form cues with your camera.</p>
                    <div className="mt-5 flex flex-wrap gap-2">
                        <Button asChild className="rounded-sm bg-primary px-4 text-primary-foreground hover:bg-primary/90">
                            <Link to="/workout"><Camera size={16} className="mr-2" /> Start workout</Link>
                        </Button>
                        <Button asChild variant="outline" className="rounded-sm border-white/35 bg-[#22291e]/90 text-white hover:bg-white/15 hover:text-white">
                            <Link to="/rooms"><Users size={16} className="mr-2" /> Workout rooms</Link>
                        </Button>
                    </div>
                </div>
            </section>

            <section aria-label="Total activity" aria-busy={loading} className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                {metrics.map(({ label, value, icon: Icon }) => (
                    <Card key={label} className="min-w-0 px-3 py-4 sm:px-4">
                        <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground sm:text-sm"><Icon size={16} aria-hidden="true" className="shrink-0 text-primary" />{label}</p>
                        <p className="mt-2 text-xl font-semibold tabular-nums tracking-[-0.05em] sm:text-3xl">{value}</p>
                    </Card>
                ))}
            </section>
            {partialError && <p role="status" className="text-sm text-muted-foreground">Some workout data could not be loaded.</p>}

            <div className="grid gap-4 xl:grid-cols-2">
                <Card className="min-w-0">
                    <CardHeader>
                        <CardTitle>Calorie trend</CardTitle>
                        <CardDescription>Estimated active calories over the last seven days</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {chartData.length > 0 ? (
                            <div className="h-52 min-w-0 sm:h-64">
                                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                                    <BarChart data={chartData} margin={{ top: 8, left: 0, right: 3, bottom: 0 }}>
                                        <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                                        <XAxis dataKey="date" tickFormatter={(date) => new Date(`${date.slice(0, 10)}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short' })} axisLine={false} tickLine={false} fontSize={12} stroke="hsl(var(--muted-foreground))" />
                                        <YAxis width={32} axisLine={false} tickLine={false} fontSize={12} stroke="hsl(var(--muted-foreground))" />
                                        <Tooltip cursor={false} formatter={(value) => [`${value} kcal`, 'Estimated calories']} />
                                        <Bar dataKey="calories" fill="hsl(var(--primary))" radius={[2, 2, 0, 0]} maxBarSize={34} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        ) : <p className="rounded-lg bg-muted p-5 text-sm text-muted-foreground">{loading ? 'Loading your activity…' : 'Your calorie estimates will appear here after a workout.'}</p>}
                    </CardContent>
                </Card>

                <Card className="min-w-0">
                    <CardHeader>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <CardTitle>Recent workouts</CardTitle>
                            <Link to="/stats" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">View statistics <ArrowRight size={14} aria-hidden="true" /></Link>
                        </div>
                    </CardHeader>
                    <CardContent>
                        {recentSessions.length ? (
                            <ul className="divide-y">
                                {recentSessions.map((session) => (
                                    <li key={session.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-semibold" title={workoutName(session.exercises_done)}>{workoutName(session.exercises_done)}</p>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                {new Date(`${session.session_date.slice(0, 10)}T00:00:00`).toLocaleDateString()} · {session.total_reps} reps · {session.active_minutes.toFixed(1)} min
                                            </p>
                                        </div>
                                        <p className="shrink-0 text-right text-sm font-semibold tabular-nums">{session.total_calories.toFixed(1)} <span className="text-xs font-normal text-muted-foreground">kcal est.</span></p>
                                    </li>
                                ))}
                            </ul>
                        ) : <p className="rounded-lg bg-muted p-5 text-sm text-muted-foreground">{loading ? 'Loading workouts…' : 'Your saved workouts will appear here.'}</p>}
                    </CardContent>
                </Card>
            </div>
        </div>
    )
}
