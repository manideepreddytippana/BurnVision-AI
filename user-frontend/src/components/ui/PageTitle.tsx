import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

const titles: Record<string, string> = {
    '/': 'BurnVision | Put Your Effort in Focus',
    '/login': 'Sign in',
    '/register': 'Create an account',
    '/dashboard': 'Your training',
    '/workout': 'Live Workout',
    '/rooms': 'Workout Rooms',
    '/profile': 'My Profile',
    '/insights': 'Fitness Insights',
    '/alerts': 'Health Alerts',
    '/stats': 'Workout Statistics - Track and compare your workout performance',
    '/calorie-predict': 'Calorie Prediction',
    '/advanced-calorie-predict': 'Advanced Calorie Prediction',
    '/realtime-insights': 'Realtime Workout Insights',
    '/all-predictions': 'Prediction History',
    '/model-metrics': 'Model Metrics'
}

export function PageTitle() {
    const location = useLocation()

    useEffect(() => {
        const path = location.pathname
        const title = titles[path] || (path.startsWith('/rooms/') ? 'Workout Room' : 'BurnVision')
        document.title = title
    }, [location])

    return null
}
