import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bell, Clock3, Flame, Plus, Users, X } from 'lucide-react'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { useRoomSocket } from '../contexts/RoomRealtimeContext'
import { ROOM_EXERCISES, roomError, roomGoalLabel, roomsAPI, type RoomExercise, type RoomGoal, type WorkoutRoom } from '../services/rooms'
import api from '../services/api'
import { disableRoomPush, enableRoomPush, getRoomPushSubscription, supportsRoomPush } from '../services/roomPush'
import { RoomCalorieLeaderboard } from '../components/RoomCalorieLeaderboard'

export default function WorkoutRooms() {
    const navigate = useNavigate()
    const socket = useRoomSocket()
    const [rooms, setRooms] = useState<WorkoutRoom[]>([])
    const [loading, setLoading] = useState(true)
    const [creating, setCreating] = useState(false)
    const [saving, setSaving] = useState(false)
    const [listError, setListError] = useState('')
    const [formError, setFormError] = useState('')
    const [exercise, setExercise] = useState<RoomExercise>('squat')
    const [goal, setGoal] = useState<RoomGoal>('calories')
    const [pushKey, setPushKey] = useState<string>()
    const [pushEnabled, setPushEnabled] = useState(false)
    const [pushBusy, setPushBusy] = useState(false)
    const [pushError, setPushError] = useState('')

    useEffect(() => {
        if (!supportsRoomPush()) return
        let active = true
        void Promise.all([api.get<{ public_key: string | null }>('/rooms/push'), getRoomPushSubscription()])
            .then(([{ data }, subscription]) => {
                if (active) {
                    setPushKey(data.public_key ?? undefined)
                    setPushEnabled(Boolean(subscription))
                }
            }).catch(() => {})
        return () => { active = false }
    }, [])

    async function togglePush() {
        if (!pushKey) return
        setPushError('')
        setPushBusy(true)
        try {
            if (pushEnabled) await disableRoomPush()
            else await enableRoomPush(pushKey)
        } catch (error) {
            setPushError(roomError(error, error instanceof Error ? error.message : 'Could not update room notifications.'))
        } finally {
            const subscription = await getRoomPushSubscription().catch(() => undefined)
            setPushEnabled(Boolean(subscription))
            setPushBusy(false)
        }
    }

    useEffect(() => {
        let active = true
        let request = 0
        const loadRooms = async () => {
            const latest = ++request
            try {
                const { data } = await roomsAPI.list()
                if (active && latest === request) {
                    setRooms(data.rooms)
                    setListError('')
                }
            } catch (error) {
                if (active && latest === request) setListError(roomError(error, 'Could not load workout rooms.'))
            } finally {
                if (active && latest === request) setLoading(false)
            }
        }
        void loadRooms()
        socket.on('connect', loadRooms)
        socket.on('rooms:changed', loadRooms)
        const poll = window.setInterval(() => {
            if (!socket.connected) void loadRooms()
        }, 10000)
        return () => {
            active = false
            window.clearInterval(poll)
            socket.off('connect', loadRooms)
            socket.off('rooms:changed', loadRooms)
        }
    }, [socket])

    async function createRoom(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const fields = new FormData(event.currentTarget)
        setFormError('')
        setSaving(true)
        try {
            const { data } = await roomsAPI.create({
                name: String(fields.get('name')).trim(),
                exercise,
                max_participants: Number(fields.get('max_participants')),
                duration_minutes: Number(fields.get('duration_minutes')),
                tracking_version: 2,
                goal_type: goal,
                goal_target: Number(fields.get('goal_target')),
                target_calories: goal === 'calories' ? Number(fields.get('goal_target')) : 15,
            })
            navigate(`/rooms/${data.room.id}`)
        } catch (error) {
            setFormError(roomError(error, 'Could not create the workout room.'))
        } finally {
            setSaving(false)
        }
    }

    return (
        <div className="mx-auto max-w-6xl space-y-7">
            <header className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="app-page-title text-3xl font-bold tracking-tight">Workout Rooms</h1>
                    <p className="mt-1 text-muted-foreground">Join a live exercise challenge or host your own.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {pushKey && (
                        <Button variant="outline" onClick={() => void togglePush()} disabled={pushBusy}>
                            <Bell className="mr-2 h-4 w-4" />{pushEnabled ? 'Turn off device alerts' : 'Enable device alerts'}
                        </Button>
                    )}
                    <Button onClick={() => { setCreating(!creating); setFormError('') }} aria-expanded={creating}>
                        {creating ? <X className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}
                        {creating ? 'Close form' : 'Create room'}
                    </Button>
                </div>
            </header>
            {pushError && <p role="alert" className="text-sm text-destructive">{pushError}</p>}

            {creating && (
                <Card>
                    <CardHeader><CardTitle>Create a workout room</CardTitle></CardHeader>
                    <CardContent>
                        <form onSubmit={createRoom} className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="room-name">Room name</Label>
                                <Input id="room-name" name="name" maxLength={80} required placeholder="Lunch break squats" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="room-exercise">Exercise</Label>
                                <select id="room-exercise" name="exercise" value={exercise}
                                    onChange={(event) => { setExercise(event.target.value as RoomExercise); setGoal('calories') }}
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                                    {Object.entries(ROOM_EXERCISES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="room-capacity">Max participants</Label>
                                <Input id="room-capacity" name="max_participants" type="number" min={2} max={6} defaultValue={6} required />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="room-duration">Duration (minutes)</Label>
                                <Input id="room-duration" name="duration_minutes" type="number" min={1} max={60} defaultValue={10} required />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="room-goal">Challenge goal</Label>
                                <select id="room-goal" value={goal} onChange={(event) => setGoal(event.target.value as RoomGoal)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                                    <option value="calories">Estimated active calories</option>
                                    {exercise === 'plank' ? <option value="hold_seconds">Plank hold time</option> : <option value="reps">Completed reps</option>}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="room-target">{goal === 'reps' ? 'Target reps' : goal === 'hold_seconds' ? 'Target hold (seconds)' : 'Target calories (kcal)'}</Label>
                                <Input key={goal} id="room-target" name="goal_target" type="number" min={1}
                                    max={goal === 'hold_seconds' ? 3600 : 500} defaultValue={goal === 'hold_seconds' ? 30 : 15} required />
                            </div>
                            <div className="flex flex-col items-start justify-end gap-2">
                                {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
                                <Button type="submit" disabled={saving}>{saving ? 'Creating room…' : 'Create and open lobby'}</Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            )}

            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
                <div className="min-w-0 space-y-4">
                    {loading && <p role="status" className="text-muted-foreground">Loading workout rooms…</p>}
                    {listError && <p role="alert" className="text-destructive">{listError}</p>}
                    {!loading && !listError && !rooms.length && (
                        <Card><CardContent className="p-8 text-center text-muted-foreground">There are no open rooms right now.</CardContent></Card>
                    )}
                    <div className="grid gap-4 md:grid-cols-2">
                        {rooms.map((room) => (
                            <Card key={room.id}>
                                <CardHeader className="pb-3">
                                    <div className="flex items-start justify-between gap-3">
                                        <CardTitle className="break-words text-xl">{room.name}</CardTitle>
                                        <span className="whitespace-nowrap rounded-full bg-muted px-2 py-1 text-xs font-medium">
                                            {room.status === 'lobby' ? 'Open lobby' : room.status === 'active' ? 'In progress' : 'Finished'}
                                        </span>
                                    </div>
                                    <p className="text-sm text-muted-foreground">{ROOM_EXERCISES[room.exercise]}</p>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground">
                                        <span className="flex items-center gap-1"><Users className="h-4 w-4" />{room.participants.length}/{room.max_participants}</span>
                                        <span className="flex items-center gap-1"><Clock3 className="h-4 w-4" />{room.duration_minutes} min</span>
                                        <span className="flex items-center gap-1"><Flame className="h-4 w-4" />{roomGoalLabel(room)} target</span>
                                    </div>
                                    <Button asChild variant="outline"><Link to={`/rooms/${room.id}`}>{room.status === 'finished' ? 'View results' : 'Open room'}</Link></Button>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </div>
                <aside aria-label="Room calorie leaderboard" className="min-w-0 xl:sticky xl:top-20"><RoomCalorieLeaderboard /></aside>
            </div>
        </div>
    )
}
