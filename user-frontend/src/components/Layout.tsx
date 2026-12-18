import { useState, useEffect } from 'react'
import { Link, Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useRoomSocket } from '../contexts/RoomRealtimeContext'
import { Button } from './ui/button'
import { Brand } from './Brand'
import { Avatar, AvatarFallback } from './ui/avatar'
import {
    LayoutDashboard,
    Camera,
    User,
    Lightbulb,
    Bell,
    BarChart3,
    LogOut,
    Menu,
    X,
    Calculator,
    History,
    Brain,
    Dumbbell,
    Activity,
    Users
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import api from '../services/api'
import LogoutModal from './LogoutModal'
import { ThemeToggle } from './ui/ThemeToggle'
import { Toast, ToastAction, ToastClose, ToastDescription, ToastTitle, ToastViewport } from './ui/toast'
import type { RoomInvitation } from '../services/rooms'
import { disableRoomPush } from '../services/roomPush'

interface NavItem {
    path: string;
    icon: React.ComponentType<{ className?: string }>;
    label: string;
}

const navGroups: { label: string; items: NavItem[] }[] = [
    { label: 'Training', items: [
        { path: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
        { path: '/workout', icon: Camera, label: 'Live Workout' },
        { path: '/rooms', icon: Users, label: 'Workout Rooms' },
        { path: '/stats', icon: BarChart3, label: 'Statistics' },
    ] },
    { label: 'Insights', items: [
        { path: '/realtime-insights', icon: Activity, label: 'Realtime Insights' },
        { path: '/calorie-predict', icon: Calculator, label: 'Calorie Predict' },
        { path: '/advanced-calorie-predict', icon: Dumbbell, label: 'Advanced Predict' },
        { path: '/insights', icon: Lightbulb, label: 'AI Insights' },
        { path: '/all-predictions', icon: History, label: 'All Predictions' },
        { path: '/model-metrics', icon: Brain, label: 'Model Metrics' },
    ] },
    { label: 'Account', items: [
        { path: '/alerts', icon: Bell, label: 'Alerts' },
        { path: '/profile', icon: User, label: 'Profile' },
    ] },
]

export default function Layout(): JSX.Element {
    const { user, logout } = useAuth()
    const socket = useRoomSocket()
    const navigate = useNavigate()
    const [sidebarOpen, setSidebarOpen] = useState(false)

    useEffect(() => {
        if (!sidebarOpen) return
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setSidebarOpen(false)
        }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
    }, [sidebarOpen])
    const [unreadAlerts, setUnreadAlerts] = useState(0)
    const [showLogoutModal, setShowLogoutModal] = useState(false)
    const [invitation, setInvitation] = useState<RoomInvitation>()

    useEffect(() => {
        fetchUnreadCount()
    }, [])

    useEffect(() => {
        const refresh = () => {
            void api.get('/alerts/unread-count').then(({ data }) => setUnreadAlerts(data.unread_count)).catch(() => {})
        }
        const handleInvitation = (item: RoomInvitation) => {
            if (item.host_id === user?.id) return
            setInvitation(item)
            refresh()
        }
        socket.on('rooms:opened', handleInvitation)
        socket.on('connect', refresh)
        return () => {
            socket.off('rooms:opened', handleInvitation)
            socket.off('connect', refresh)
        }
    }, [socket, user?.id])

    const fetchUnreadCount = async () => {
        try {
            let response = await api.get('/alerts/total-count')
            let count = response.data.total_count || 0

            if (count === 0) {
                try {

                    const sessionsRes = await api.get('/workout/sessions?limit=20')
                    const sessions = sessionsRes.data.sessions || []

                    if (sessions.length > 0) {
                        const generatedAlerts = generateAlertsFromSessions(sessions)

                        if (generatedAlerts.length > 0) {
                            await api.post('/alerts/sync', { alerts: generatedAlerts })
                            response = await api.get('/alerts/total-count')
                            count = response.data.total_count || 0
                        }
                    }
                } catch (err) {
                }
            }

            setUnreadAlerts(response.data.unread_count || 0)
        } catch (error) {
            console.error('Failed to fetch alerts count:', error)
        }
    }

    const generateAlertsFromSessions = (sessions: any[]) => {
        const alerts: any[] = []
        if (sessions.length === 0) return alerts

        const latestSession = sessions[0]
        const recentSessions = sessions.slice(0, 7)
        const avgCalories = recentSessions.reduce((sum: number, s: any) => sum + s.total_calories, 0) / recentSessions.length

        const sessionDates = sessions.slice(0, 5).map((s: any) => new Date(s.session_date).toDateString())
        const uniqueDates = new Set(sessionDates)
        if (uniqueDates.size >= 5) {
            alerts.push({
                alert_type: 'overtraining',
                severity: 'warning',
                message: `You've worked out ${uniqueDates.size} days in a row! Your muscles need recovery time.`,
                suggestion: 'Take a rest day or do light stretching/yoga for active recovery.',
                is_read: false
            })
        }

        const maxCalories = Math.max(...sessions.map((s: any) => s.total_calories))
        if (latestSession.total_calories === maxCalories && latestSession.total_calories > 100) {
            alerts.push({
                alert_type: 'achievement',
                severity: 'success',
                message: `You burned ${latestSession.total_calories.toFixed(0)} calories - your best ever!`,
                suggestion: 'Celebrate and maintain this momentum!',
                is_read: false
            })
        }

        if (latestSession.total_calories < avgCalories * 0.6 && avgCalories > 50) {
            alerts.push({
                alert_type: 'fatigue',
                severity: 'warning',
                message: `Your last session burned less than usual.`,
                suggestion: 'Check if you got enough sleep and nutrition.',
                is_read: false
            })
        }

        return alerts
    }

    const handleLogout = (): void => {
        setShowLogoutModal(true)
    }

    const confirmLogout = async (): Promise<void> => {
        setShowLogoutModal(false)
        await disableRoomPush().catch(() => {})
        logout()
        navigate('/login')
    }

    const getInitials = (name: string): string => {
        return name
            .split(' ')
            .map(n => n[0])
            .join('')
            .toUpperCase()
            .slice(0, 2)
    }

    return (
        <div className="workspace min-h-screen bg-background flex relative overflow-hidden">
            <a className="app-skip-link" href="#workspace-main">Skip to content</a>
            {invitation && (
                <Toast key={invitation.id} defaultOpen onOpenChange={(open) => { if (!open) setInvitation(undefined) }}>
                    <div className="min-w-0">
                        <ToastTitle>Workout room open</ToastTitle>
                        <ToastDescription>{invitation.message}</ToastDescription>
                    </div>
                    <ToastAction asChild altText="Open the workout room">
                        <Link to={`/rooms/${invitation.id}`} onClick={() => setInvitation(undefined)}>Join room</Link>
                    </ToastAction>
                    <ToastClose />
                </Toast>
            )}
            <ToastViewport />

            <AnimatePresence>
                {sidebarOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-background/80 z-40 lg:hidden"
                        onClick={() => setSidebarOpen(false)}
                    />
                )}
            </AnimatePresence>

            <aside
                id="workspace-navigation"
                aria-label="Workout app navigation"
                className={`fixed inset-y-0 left-0 z-50 flex h-[100dvh] w-[15rem] flex-col border-r bg-background transition-transform duration-200 motion-reduce:transition-none ${sidebarOpen ? 'visible translate-x-0' : 'invisible -translate-x-full lg:visible lg:translate-x-0'}`}
            >
                <div className="flex h-16 shrink-0 items-center justify-between border-b px-4">
                    <Brand />
                    <Button type="button" variant="ghost" size="icon" aria-label="Close navigation" className="lg:hidden" onClick={() => setSidebarOpen(false)}>
                        <X size={19} />
                    </Button>
                </div>
                <nav className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-5" aria-label="Workout app">
                    {navGroups.map((group) => (
                        <div key={group.label} className="space-y-1">
                            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{group.label}</p>
                            {group.items.map((item) => (
                                <NavLink key={item.path} to={item.path} onClick={() => setSidebarOpen(false)} className={({ isActive }) => isActive ? 'sidebar-link active' : 'sidebar-link'}>
                                    <item.icon className="h-[17px] w-[17px] shrink-0" />
                                    {item.label}
                                </NavLink>
                            ))}
                        </div>
                    ))}
                </nav>

                <div className="flex shrink-0 items-center gap-3 border-t px-4 py-3.5">
                    <Avatar className="h-9 w-9 shrink-0">
                        <AvatarFallback className="bg-accent text-sm font-semibold text-accent-foreground">
                            {user?.name ? getInitials(user.name) : 'U'}
                        </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{user?.name || 'User'}</p>
                        <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                    </div>
                    <Button variant="ghost" size="icon" aria-label="Log out" title="Log out" onClick={handleLogout} className="h-8 w-8 shrink-0 text-muted-foreground">
                        <LogOut className="h-4 w-4" />
                    </Button>
                </div>
            </aside>

            <div className="flex min-w-0 flex-1 flex-col lg:ml-[15rem]">
                <header className="fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between gap-2 border-b bg-background px-4 lg:left-[15rem] lg:justify-end lg:px-7">
                    <div className="flex items-center gap-2 lg:hidden">
                        <Button variant="ghost" size="icon" aria-label="Open navigation" aria-expanded={sidebarOpen} aria-controls="workspace-navigation" onClick={() => setSidebarOpen(true)}>
                            <Menu size={20} />
                        </Button>
                        <Brand />
                    </div>
                    <div className="flex items-center gap-1.5">
                        <ThemeToggle />
                        <Button variant="ghost" size="icon" aria-label="Alerts" title="Alerts" className="relative text-muted-foreground hover:text-foreground" onClick={() => navigate('/alerts')}>
                            <Bell className="h-5 w-5" />
                            {unreadAlerts > 0 && (
                                <span className="absolute right-0 top-0 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-0.5 text-[10px] text-destructive-foreground">
                                    {unreadAlerts > 9 ? '9+' : unreadAlerts}
                                </span>
                            )}
                        </Button>
                    </div>
                </header>

                <main id="workspace-main" className="mx-auto mt-16 w-full max-w-[1440px] min-w-0 flex-1 p-4 pb-10 sm:p-6 lg:px-8 lg:py-7">
                    <Outlet />
                </main>
            </div>

            <LogoutModal
                isOpen={showLogoutModal}
                onCancel={() => setShowLogoutModal(false)}
                onConfirm={confirmLogout}
            />
        </div>
    )
}
