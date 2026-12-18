import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { io, type Socket } from 'socket.io-client'
import api from '../services/api'
import type { RoomInvitation, WorkoutRoom } from '../services/rooms'

interface ServerEvents {
    'rooms:leaderboard-changed': () => void
    'rooms:opened': (invitation: RoomInvitation) => void
    'rooms:changed': (room: { id: number }) => void
    'rooms:state': (room: WorkoutRoom) => void
}

interface ClientEvents {
    'rooms:watch': (roomId: number | null) => void
}

type RoomSocket = Socket<ServerEvents, ClientEvents>
const RoomRealtimeContext = createContext<RoomSocket | null>(null)

export function RoomRealtimeProvider({ children }: { children: ReactNode }) {
    const [socket] = useState<RoomSocket>(() => io(
        import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') || window.location.origin,
        {
            autoConnect: false,
            auth: (callback) => callback({ token: localStorage.getItem('accessToken') }),
        },
    ))

    useEffect(() => {
        let active = true
        const reconnect = async () => {
            if (!active || socket.active) return
            try {
                await api.get('/auth/me')
                if (active) socket.connect()
            } catch {
                // The API client handles an expired login.
            }
        }
        let reconnectTimer: number | undefined
        const retry = () => {
            window.clearTimeout(reconnectTimer)
            if (!socket.active) reconnectTimer = window.setTimeout(() => void reconnect(), 5000)
        }
        socket.on('connect_error', retry)
        socket.on('disconnect', retry)
        socket.connect()
        return () => {
            active = false
            window.clearTimeout(reconnectTimer)
            socket.off('connect_error', retry)
            socket.off('disconnect', retry)
            socket.disconnect()
        }
    }, [socket])

    return <RoomRealtimeContext.Provider value={socket}>{children}</RoomRealtimeContext.Provider>
}

export function useRoomSocket() {
    const socket = useContext(RoomRealtimeContext)
    if (!socket) throw new Error('Room realtime connection requires RoomRealtimeProvider')
    return socket
}
