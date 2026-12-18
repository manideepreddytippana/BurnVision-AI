import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Clock3, Flame, Trophy, Users, Video } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useRoomSocket } from '../contexts/RoomRealtimeContext'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { ROOM_EXERCISES, roomError, roomGoalLabel, roomGoalValue, roomsAPI, type RoomVideoCredentials, type WorkoutRoom } from '../services/rooms'
import { WORKOUT_EXERCISES, type TrackingUpdate } from '../lib/exerciseTracking'

const WorkoutRoomVideo = lazy(() => import('../components/WorkoutRoomVideo'))
const timestamp = (iso: string | null) => iso ? Date.parse(iso) : 0

function useWorkoutRoom(roomId: number) {
    const socket = useRoomSocket()
    const [room, setRoom] = useState<WorkoutRoom>()
    const [error, setError] = useState('')
    const [offset, setOffset] = useState(0)
    const latest = useRef<WorkoutRoom>()
    const applyRoom = useCallback((next: WorkoutRoom) => {
        if (next.id !== roomId || (latest.current && next.revision < latest.current.revision)) return
        latest.current = next
        setOffset(timestamp(next.server_time) - Date.now())
        setRoom(next)
        setError('')
    }, [roomId])

    useEffect(() => {
        let active = true
        const refresh = async () => {
            try {
                const { data } = await roomsAPI.get(roomId)
                if (active) applyRoom(data.room)
            } catch (requestError) {
                if (active && !latest.current) setError(roomError(requestError, 'Could not load this workout room.'))
            }
        }
        const watch = () => {
            socket.emit('rooms:watch', roomId)
            void refresh()
        }
        socket.on('rooms:state', applyRoom)
        socket.on('connect', watch)
        if (socket.connected) watch()
        else void refresh()
        const poll = window.setInterval(() => {
            const current = latest.current
            const deadline = timestamp(current?.ends_at || current?.lobby_expires_at || null)
            if (!socket.connected || (current?.status === 'active' && Date.now() >= deadline)) void refresh()
        }, 5000)
        return () => {
            active = false
            window.clearInterval(poll)
            socket.off('rooms:state', applyRoom)
            socket.off('connect', watch)
            if (socket.connected) socket.emit('rooms:watch', null)
        }
    }, [applyRoom, roomId, socket])

    return { room, latest, error, offset, applyRoom }
}

function Leaderboard({ room, userId }: { room: WorkoutRoom; userId?: number }) {
    const target = room.goal_target ?? room.target_calories
    return (
        <Card className="h-fit">
            <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg"><Trophy className="h-5 w-5 text-primary" />Leaderboard</CardTitle>
                <p className="text-sm text-muted-foreground">Target {roomGoalLabel(room)}{room.goal_type === 'calories' || !room.goal_type ? ' · Estimated active kcal' : ''}</p>
            </CardHeader>
            <CardContent className="space-y-4">
                <ol className="space-y-4">
                    {room.participants.map((participant, index) => (
                        <li key={participant.user_id} className="space-y-2">
                            <div className="flex items-center gap-2">
                                <span className="w-5 shrink-0 text-sm tabular-nums text-muted-foreground">{index + 1}</span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium">
                                        {participant.name}{participant.user_id === userId ? ' (you)' : ''}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {room.exercise === 'plank' ? `${((participant.active_ms ?? 0) / 1000).toFixed(1)} s hold` : `${participant.reps} reps`}
                                        {' · '}{(Math.floor(participant.calories * 10) / 10).toFixed(1)} kcal
                                    </p>
                                </div>
                                <span className="shrink-0 font-semibold tabular-nums">
                                    {room.goal_type === 'reps' ? participant.reps : (Math.floor(roomGoalValue(room, participant) * 10) / 10).toFixed(1)}
                                </span>
                            </div>
                            <progress
                                className="h-2 w-full rounded-full accent-primary"
                                aria-label={`${participant.name}'s challenge progress`}
                                value={Math.min(roomGoalValue(room, participant), target)}
                                max={target}
                            />
                        </li>
                    ))}
                </ol>
            </CardContent>
        </Card>
    )
}

function WorkoutRoomPage({ roomId }: { roomId: number }) {
    const { user } = useAuth()
    const navigate = useNavigate()
    const { room, latest, error, offset, applyRoom } = useWorkoutRoom(roomId)
    const [now, setNow] = useState(Date.now)
    const [busy, setBusy] = useState(false)
    const [actionError, setActionError] = useState('')
    const [scoreError, setScoreError] = useState('')
    const [video, setVideo] = useState<RoomVideoCredentials>()
    const pendingReps = useRef(0)
    const pendingActiveMs = useRef(0)
    const postingScore = useRef(false)
    const mounted = useRef(false)
    const sessionClock = now + offset
    const participant = room?.participants.find((member) => member.user_id === user?.id)
    const inRoom = participant !== undefined
    const host = room?.host_id === user?.id
    const isRunning = room?.status === 'active' && sessionClock >= timestamp(room.starts_at) && sessionClock < timestamp(room.ends_at)
    const countdown = room?.status === 'active' ? Math.max(0, Math.ceil((timestamp(room.starts_at) - sessionClock) / 1000)) : 0
    const secondsLeft = room?.status === 'active'
        ? Math.max(0, Math.ceil((timestamp(room.ends_at) - Math.max(sessionClock, timestamp(room.starts_at))) / 1000))
        : 0

    useEffect(() => {
        mounted.current = true
        const timer = window.setInterval(() => setNow(Date.now()), 250)
        return () => {
            mounted.current = false
            window.clearInterval(timer)
        }
    }, [])

    useEffect(() => {
        pendingReps.current = Math.max(pendingReps.current, participant?.reps ?? 0)
        pendingActiveMs.current = Math.max(pendingActiveMs.current, participant?.active_ms ?? 0)
    }, [participant?.reps, participant?.active_ms])

    const postScore = useCallback(async () => {
        const current = latest.current
        const accepted = current?.participants.find((member) => member.user_id === user?.id)
        const activeMs = current?.tracking_version === 2 ? Math.floor(pendingActiveMs.current) : undefined
        if (postingScore.current || !accepted || (pendingReps.current <= accepted.reps && (activeMs ?? 0) <= (accepted.active_ms ?? 0))) return
        postingScore.current = true
        try {
            const { data } = await roomsAPI.score(roomId, pendingReps.current, activeMs)
            if (mounted.current) {
                applyRoom(data.room)
                setScoreError('')
            }
        } catch (requestError) {
            if (mounted.current) setScoreError(roomError(requestError, 'Score update delayed. Retrying…'))
        } finally {
            postingScore.current = false
        }
    }, [applyRoom, latest, roomId, user?.id])

    const updateProgress = useCallback((progress: TrackingUpdate) => {
        const current = latest.current
        const time = Date.now() + offset
        if (current?.status === 'active' && time >= timestamp(current.starts_at) && time < timestamp(current.ends_at)) {
            pendingActiveMs.current += progress.activeMs
            if (progress.rep?.complete) {
                pendingReps.current += 1
                void postScore()
            }
        }
    }, [latest, offset, postScore])

    useEffect(() => {
        if (!isRunning || !inRoom) return
        const batch = window.setInterval(() => void postScore(), 1000)
        return () => window.clearInterval(batch)
    }, [inRoom, isRunning, postScore])

    async function roomAction(action: 'join' | 'leave' | 'start') {
        setBusy(true)
        setActionError('')
        try {
            const { data } = await roomsAPI[action](roomId)
            applyRoom(data.room)
            if (action === 'leave') navigate('/rooms')
        } catch (requestError) {
            setActionError(roomError(requestError, 'Could not update the workout room.'))
        } finally {
            setBusy(false)
        }
    }

    async function connectVideo() {
        setBusy(true)
        setActionError('')
        try {
            const { data } = await roomsAPI.videoToken(roomId)
            setVideo(data)
        } catch (requestError) {
            setActionError(roomError(requestError, 'Could not connect to live video.'))
        } finally {
            setBusy(false)
        }
    }

    const disconnectVideo = useCallback((message?: string) => {
        setVideo(undefined)
        if (message) setActionError(message)
    }, [])

    if (!room) return (
        <div className="space-y-4">
            <Button asChild variant="ghost"><Link to="/rooms"><ArrowLeft className="mr-2 h-4 w-4" />Workout Rooms</Link></Button>
            <p role={error ? 'alert' : 'status'}>{error || 'Loading workout room…'}</p>
        </div>
    )

    const finished = room.status === 'finished' || room.status === 'cancelled'
    const winner = room.participants.find((member) => member.user_id === room.winner_id)
    const canJoin = room.status === 'lobby' && !inRoom && room.participants.length < room.max_participants
    const timer = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`

    return (
        <div className="mx-auto max-w-[1500px] space-y-5">
            <Button asChild variant="ghost" className="-ml-3"><Link to="/rooms"><ArrowLeft className="mr-2 h-4 w-4" />Workout Rooms</Link></Button>
            <header className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                    <h1 className="app-page-title break-words text-3xl font-bold tracking-tight">{room.name}</h1>
                    <p className="mt-1 text-muted-foreground">{ROOM_EXERCISES[room.exercise]}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {canJoin && <Button onClick={() => void roomAction('join')} disabled={busy}>Join room</Button>}
                    {room.status === 'lobby' && inRoom && (
                        <Button variant="outline" onClick={() => void roomAction('leave')} disabled={busy}>{host ? 'Cancel lobby' : 'Leave lobby'}</Button>
                    )}
                    {host && room.status === 'lobby' && (
                        <Button onClick={() => void roomAction('start')} disabled={busy || room.participants.length < 2}>Start challenge</Button>
                    )}
                </div>
            </header>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
                <span className="flex items-center gap-2"><Users className="h-4 w-4" />{room.participants.length}/{room.max_participants} participants</span>
                <span className="flex items-center gap-2"><Flame className="h-4 w-4" />{roomGoalLabel(room)} target</span>
                <span className="flex items-center gap-2"><Clock3 className="h-4 w-4" />
                    {room.status === 'active' ? <span role="timer">{countdown ? `Starts in ${countdown}s` : `${timer} remaining`}</span> : `${room.duration_minutes} min`}
                </span>
            </div>
            {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
            {scoreError && isRunning && <p role="status" className="text-sm text-muted-foreground">{scoreError}</p>}
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_18rem] 2xl:grid-cols-[minmax(0,1fr)_22rem]">
                <Card>
                    <CardHeader className="pb-4">
                        <CardTitle>
                            {finished ? 'Challenge result' : room.status === 'lobby' ? 'Workout lobby' : 'Live workout'}
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {finished ? (
                            <div role="status" className="rounded-lg border bg-muted/50 p-6">
                                <p className="text-xl font-semibold">
                                    {winner ? `${winner.name} wins!` : room.status === 'cancelled' ? 'Lobby closed' : 'Target not reached'}
                                </p>
                                {winner && <p className="mt-1 text-muted-foreground">{winner.calories.toFixed(1)} estimated kcal · {room.exercise === 'plank' ? `${((winner.active_ms ?? 0) / 1000).toFixed(1)} s hold` : `${winner.reps} reps`}</p>}
                            </div>
                        ) : inRoom && video ? (
                            <Suspense fallback={<p role="status">Loading room video…</p>}>
                                <WorkoutRoomVideo credentials={video} room={room} tracking={isRunning} onProgress={updateProgress} onDisconnect={disconnectVideo} />
                            </Suspense>
                        ) : (
                            <div className="flex min-h-60 flex-col items-center justify-center gap-4 rounded-lg border border-dashed p-6 text-center">
                                <Video className="h-8 w-8 text-muted-foreground" aria-hidden />
                                <p className="text-sm text-muted-foreground">
                                    {inRoom
                                        ? WORKOUT_EXERCISES[room.exercise].view
                                        : room.status === 'active' ? 'This challenge is already in progress.'
                                            : canJoin ? 'Join the room to connect your camera and compete.' : 'This room is full.'}
                                </p>
                                {inRoom && <Button onClick={() => void connectVideo()} disabled={busy}>Connect camera</Button>}
                            </div>
                        )}
                        {room.status === 'lobby' && host && room.participants.length < 2 && (
                            <p className="mt-4 text-sm text-muted-foreground">At least one other participant must join before you can start.</p>
                        )}
                    </CardContent>
                </Card>
                <Leaderboard room={room} userId={user?.id} />
            </div>
        </div>
    )
}

export default function WorkoutRoomRoute() {
    const { roomId } = useParams()
    const id = Number(roomId)
    if (!Number.isSafeInteger(id) || id < 1 || id >= 2 ** 31) return <Link to="/rooms">Return to Workout Rooms</Link>
    return <WorkoutRoomPage key={id} roomId={id} />
}
