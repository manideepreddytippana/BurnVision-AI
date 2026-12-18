import { useEffect, useState } from 'react'
import { Flame, Trophy } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useRoomSocket } from '../contexts/RoomRealtimeContext'
import { roomsAPI, type RoomCalorieLeaderboard, type RoomCalorieStanding } from '../services/rooms'
import { Card, CardContent, CardHeader, CardTitle } from './ui/card'
import { Button } from './ui/button'

export function RoomCalorieLeaderboard() {
    const { user } = useAuth()
    const socket = useRoomSocket()
    const [data, setData] = useState<RoomCalorieLeaderboard>()
    const [error, setError] = useState(false)
    const [retry, setRetry] = useState(0)

    useEffect(() => {
        let active = true
        let loading = false
        let scheduled: number | undefined
        let dirty = false
        async function refresh() {
            if (loading) { dirty = true; return }
            loading = true
            dirty = false
            try {
                const response = await roomsAPI.leaderboard()
                if (active) { setData(response.data); setError(false) }
            } catch {
                if (active) setError(true)
            } finally {
                loading = false
                if (active && dirty) schedule()
            }
        }
        function schedule() {
            if (scheduled !== undefined) return
            scheduled = window.setTimeout(() => {
                scheduled = undefined
                void refresh()
            }, 1000)
        }
        void refresh()
        socket.on('connect', schedule)
        socket.on('rooms:leaderboard-changed', schedule)
        const poll = window.setInterval(() => void refresh(), 10000)
        return () => {
            active = false
            window.clearTimeout(scheduled)
            window.clearInterval(poll)
            socket.off('connect', schedule)
            socket.off('rooms:leaderboard-changed', schedule)
        }
    }, [retry, socket])

    function standing(row: RoomCalorieStanding) {
        const own = row.user_id === user?.id
        return (
            <li key={row.user_id} className={`flex min-w-0 items-center gap-3 rounded-lg px-3 py-3 ${own ? 'bg-accent text-accent-foreground' : ''}`}>
                <span className="w-6 shrink-0 text-center text-sm font-semibold tabular-nums" aria-label={`Rank ${row.rank}`}>{row.rank}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium" title={row.name}>{row.name}{own && <span className="ml-1 text-xs">(You)</span>}</span>
                <span className="shrink-0 text-right text-sm font-semibold tabular-nums">{row.calories.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}<span className="ml-1 text-xs font-normal">kcal</span></span>
            </li>
        )
    }

    return (
        <Card className="min-w-0">
            <CardHeader>
                <CardTitle className="flex items-center gap-2"><Trophy className="h-5 w-5 text-primary" aria-hidden="true" />Calorie leaderboard</CardTitle>
                <p className="text-sm text-muted-foreground">All time · All workout rooms</p>
                <p className="text-xs leading-relaxed text-muted-foreground">Total estimated calories earned across your room workouts.</p>
            </CardHeader>
            <CardContent className="px-3 pb-4">
                {error && <div role="status" className="mb-2 px-3 text-sm text-muted-foreground">Leaderboard updates are delayed. <Button variant="link" className="h-auto p-0" onClick={() => setRetry((value) => value + 1)}>Retry</Button></div>}
                {!data && !error && <p role="status" className="px-3 text-sm text-muted-foreground">Loading rankings…</p>}
                {data && <>
                    {data.leaders.length ? <ol aria-label="All-time room calorie rankings">{data.leaders.map(standing)}</ol> : (
                        <p className="px-3 pb-3 text-sm text-muted-foreground">Earn calories in a workout room to start the leaderboard.</p>
                    )}
                    {data.you && !data.leaders.some((row) => row.user_id === data.you?.user_id) && (
                        <div className="mt-2 border-t pt-2"><ol aria-label="Your room calorie ranking">{standing(data.you)}</ol></div>
                    )}
                    {!data.you && <p className="mt-2 flex items-start gap-2 border-t px-3 pt-3 text-xs text-muted-foreground"><Flame className="h-4 w-4 shrink-0" aria-hidden="true" />Your rank appears after you earn calories in a room.</p>}
                </>}
            </CardContent>
        </Card>
    )
}
