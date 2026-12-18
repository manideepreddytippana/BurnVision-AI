import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { ReactNode } from 'react'

interface ProtectedRouteProps {
    children: ReactNode;
}

export default function ProtectedRoute({ children }: ProtectedRouteProps): JSX.Element {
    const { isAuthenticated, loading } = useAuth()
    const { pathname } = useLocation()

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-background">
                <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
        )
    }

    if (!isAuthenticated) {
        const roomPath = /^\/rooms\/\d+$/.test(pathname) ? pathname : undefined
        return <Navigate to="/login" replace state={{ roomPath }} />
    }

    return <>{children}</>
}
