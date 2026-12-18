import { useCallback, useEffect, useRef, useState } from 'react'
import { Activity, Camera, Clock3, Flame, Maximize, Minimize, Play, Target, VideoOff } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import api from '../services/api'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Label } from '../components/ui/label'
import { Input } from '../components/ui/input'
import { WorkoutPoseOverlay } from '../components/WorkoutPoseOverlay'
import { WorkoutTechnique, WorkoutTechniqueSummary } from '../components/WorkoutTechnique'
import { WORKOUT_EXERCISES, type ExerciseId, type TrackingFrame, type TrackingUpdate } from '../lib/exerciseTracking'
import { LiveWorkoutTracker, POSTURE_VERSION } from '../lib/postureAssessment'
import { isPilotExercise, MAX_POSE_AGE_MS } from '../lib/poseQuality'
import { MAX_REPLAY_FRAMES, type PostureRecording } from '../lib/postureReplay'
import { encodeRoomPose, type ReceivedPoseFrame } from '../lib/roomPosePacket'
import { activeCalories, durationTotal, WorkoutMetrics, type EnergyProfile } from '../lib/workoutMetrics'
import { useWorkoutPose } from '../lib/useWorkoutPose'
import { useCameraFullscreen } from '../lib/useCameraFullscreen'
import { WorkoutStartCountdown } from '../lib/workoutStartCountdown'
import { useWorkoutVoice } from '../lib/useWorkoutVoice'
import './LiveWorkout.css'

type Phase = 'setup' | 'arming' | 'recording' | 'review'
interface SavedSession {
    id: number
    session_date: string
    exercises_done: string
    total_reps: number
    plank_seconds: number
    total_calories: number
    active_minutes: number
    tracking?: { version: number } | null
}
interface SessionStart {
    id: string
    wallClock: string
    startedAt: number
    weight: number
}

const exercises = Object.keys(WORKOUT_EXERCISES) as ExerciseId[]
const localIdentity = 'solo'

function displayTime(milliseconds: number) {
    const seconds = Math.floor(milliseconds / 1000)
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

export default function LiveWorkout() {
    const { user } = useAuth()
    const [video, setVideo] = useState<HTMLVideoElement | null>(null)
    const [camera, setCamera] = useState<'off' | 'opening' | 'on'>('off')
    const { stage, fullscreenButton, mode, toggleFullscreen } = useCameraFullscreen(camera === 'on')
    const [phase, setPhase] = useState<Phase>('setup')
    const currentPhase = useRef<Phase>('setup')
    const countdown = useRef<WorkoutStartCountdown>()
    const [countdownSeconds, setCountdownSeconds] = useState<number | null>(null)
    const countdownAudio = useRef<AudioContext>()
    const [exercise, setExercise] = useState<ExerciseId>('squat')
    const [variant, setVariant] = useState('standard')
    const [weight, setWeight] = useState(() => user?.weight?.toString() ?? '')
    const [profile, setProfile] = useState<EnergyProfile>()
    const [profileError, setProfileError] = useState(false)
    const [error, setError] = useState('')
    const [update, setUpdate] = useState<TrackingUpdate>()
    const [saving, setSaving] = useState(false)
    const [saved, setSaved] = useState<SavedSession>()
    const [notes, setNotes] = useState<string[]>([])
    const [history, setHistory] = useState<SavedSession[]>([])
    const [captureNextSet, setCaptureNextSet] = useState(false)
    const [sampleReady, setSampleReady] = useState(false)
    const poseSample = useRef<PostureRecording>()
    const capturingSample = useRef(false)
    const stream = useRef<MediaStream>()
    const cameraRequest = useRef(0)
    const frames = useRef(new Map<string, ReceivedPoseFrame>())
    const tracker = useRef(new LiveWorkoutTracker('squat'))
    const trackerSince = useRef(-Infinity)
    const metrics = useRef(new WorkoutMetrics())
    const session = useRef<SessionStart>()
    const finishedAt = useRef(0)
    const savingRequest = useRef(false)
    const voice = useWorkoutVoice(camera === 'on' && phase === 'recording', phase !== 'arming')
    const definition = WORKOUT_EXERCISES[exercise]

    function resetTracker(next = exercise, nextVariant = variant) {
        tracker.current = new LiveWorkoutTracker(next, nextVariant)
        trackerSince.current = performance.now()
        frames.current.clear()
    }

    async function loadProfile() {
        setProfileError(false)
        try {
            const { data } = await api.get<EnergyProfile>('/workout/tracking-profile')
            setProfile(data)
        } catch {
            setProfileError(true)
        }
    }

    async function loadHistory() {
        try {
            const { data } = await api.get<{ sessions: SavedSession[] }>('/workout/sessions', { params: { limit: 5 } })
            setHistory(data.sessions)
        } catch {
            // Recent history can load again when the workout is saved.
        }
    }

    useEffect(() => {
        void loadProfile()
        void loadHistory()
        return () => {
            cameraRequest.current += 1
            stream.current?.getTracks().forEach((track) => track.stop())
            void countdownAudio.current?.close().catch(() => {})
            countdownAudio.current = undefined
        }
    }, [])

    const changePhase = useCallback((next: Phase) => {
        if (next !== 'arming') {
            countdown.current = undefined
            setCountdownSeconds(null)
        }
        currentPhase.current = next
        setPhase(next)
    }, [])

    function stopCamera() {
        finalizeSet()
        cameraRequest.current += 1
        stream.current?.getTracks().forEach((track) => track.stop())
        stream.current = undefined
        if (video) video.srcObject = null
        frames.current.clear()
        setCamera('off')
        setUpdate(undefined)
        resetTracker()
        if (currentPhase.current === 'recording' || currentPhase.current === 'arming') changePhase('setup')
    }

    async function openCamera() {
        if (!video || !navigator.mediaDevices?.getUserMedia) {
            setError('Open BurnVision using HTTPS or localhost to use the camera.')
            return
        }
        const request = ++cameraRequest.current
        setError('')
        setCamera('opening')
        try {
            const next = await navigator.mediaDevices.getUserMedia({
                audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
            })
            if (cameraRequest.current !== request) {
                next.getTracks().forEach((track) => track.stop())
                return
            }
            stream.current = next
            video.srcObject = next
            await video.play()
            if (cameraRequest.current !== request) return
            next.getVideoTracks()[0]?.addEventListener('ended', () => {
                if (cameraRequest.current !== request) return
                stopCamera()
                setError('The camera disconnected. Reconnect it before starting the next set.')
            }, { once: true })
            setCamera('on')
        } catch {
            if (cameraRequest.current !== request) return
            stopCamera()
            setError('Could not open the camera. Check browser permissions and try again.')
        }
    }

    function onFrame(frame: TrackingFrame) {
        if (frame.timestamp < trackerSince.current) return
        if (frame.landmarks?.length && (frame.receivedAt ?? frame.timestamp) - frame.timestamp <= MAX_POSE_AGE_MS) frames.current.set(localIdentity, { packet: encodeRoomPose(frame.landmarks), receivedAt: frame.timestamp })
        else frames.current.delete(localIdentity)
        const active = currentPhase.current === 'recording'
        if (capturingSample.current && poseSample.current) {
            poseSample.current.frames.push({ frame, active })
            if (poseSample.current.frames.length >= MAX_REPLAY_FRAMES) stopSampleCapture()
        }
        const next = tracker.current.update(frame, active)
        const start = countdown.current
        if (start) {
            const previous = start.seconds
            const seconds = start.update(frame.timestamp, next.ready)
            if (previous !== seconds) {
                setCountdownSeconds(seconds)
                if (seconds !== null) playCountdownTone(seconds === 0)
            }
            if (seconds === 0) beginRecording(frame.timestamp)
        }
        if (active) {
            metrics.current.add(exercise, next, frame.timestamp)
            voice.update(next.correctionCode)
        }
        setUpdate(next)
    }

    const poseState = useWorkoutPose(camera === 'on' ? video : null, onFrame)
    const stopVoice = voice.stop
    useEffect(() => {
        if (poseState === 'error') {
            stopVoice()
            if (currentPhase.current === 'recording' || currentPhase.current === 'arming') pauseSet()
        }
    }, [changePhase, poseState, stopVoice])
    const weightKg = Number(weight)
    const validWeight = Number.isFinite(weightKg) && weightKg >= 20 && weightKg <= 500
    const canStartSet = camera === 'on' && poseState !== 'error' && validWeight && Boolean(profile)
    const total = metrics.current
    const activeMs = durationTotal(total.active)
    const reps = total.reps[exercise] ?? 0
    const exerciseActiveMs = total.active[exercise] ?? 0
    const calories = profile ? exercises.reduce((sum, id) => sum + activeCalories(
        profile, id, session.current?.weight ?? weightKg, total.active[id] ?? 0,
    ), 0) : 0

    function selectExercise(next: ExerciseId) {
        setExercise(next)
        setVariant('standard')
        resetTracker(next, 'standard')
        setUpdate(undefined)
    }

    function selectVariant(next: string) {
        setVariant(next)
        resetTracker(exercise, next)
        setUpdate(undefined)
    }

    function startSet() {
        if (!canStartSet || currentPhase.current !== 'setup') return
        if (typeof AudioContext === 'function') {
            try {
                countdownAudio.current ??= new AudioContext()
                void countdownAudio.current.resume().catch(() => {})
            } catch {
                // The visible countdown also works on devices that cannot play the tones.
            }
        }
        resetTracker()
        if (import.meta.env.DEV && captureNextSet && isPilotExercise(exercise)) {
            poseSample.current = { version: 1, postureVersion: POSTURE_VERSION, exercise, variant, frames: [] }
            capturingSample.current = true
            setSampleReady(false)
            setCaptureNextSet(false)
        }
        setUpdate(undefined)
        countdown.current = new WorkoutStartCountdown()
        changePhase('arming')
    }

    function playCountdownTone(begin: boolean) {
        const audio = countdownAudio.current
        if (audio?.state !== 'running') return
        const now = audio.currentTime
        const duration = begin ? 0.22 : 0.12
        const oscillator = audio.createOscillator()
        const volume = audio.createGain()
        oscillator.frequency.value = begin ? 880 : 520
        volume.gain.setValueAtTime(0, now)
        volume.gain.linearRampToValueAtTime(0.14, now + 0.02)
        volume.gain.linearRampToValueAtTime(0, now + duration)
        oscillator.connect(volume).connect(audio.destination)
        oscillator.start(now)
        oscillator.stop(now + duration)
    }

    function beginRecording(timestamp: number) {
        session.current ??= { id: crypto.randomUUID(), wallClock: new Date().toISOString(), startedAt: timestamp, weight: weightKg }
        metrics.current.beginSet()
        tracker.current.startFromReadyPose()
        changePhase('recording')
    }

    function pauseSet() {
        finalizeSet()
        resetTracker()
        changePhase('setup')
        setUpdate(undefined)
    }

    function stopSampleCapture(timestamp = performance.now()) {
        if (!capturingSample.current) return
        capturingSample.current = false
        if (poseSample.current) poseSample.current.endedAt = timestamp
        setSampleReady(Boolean(poseSample.current?.frames.length))
    }

    function finalizeSet(timestamp = performance.now()) {
        stopSampleCapture(timestamp)
        if (currentPhase.current !== 'recording') return
        const final = tracker.current.finishSet(timestamp)
        if (final) metrics.current.add(tracker.current.exercise, final, timestamp)
    }

    function downloadSample() {
        if (!poseSample.current?.frames.length) return
        const url = URL.createObjectURL(new Blob([JSON.stringify(poseSample.current)], { type: 'application/json' }))
        const link = document.createElement('a')
        link.href = url
        link.download = 'burnvision-' + poseSample.current.exercise + '-pose.json'
        link.click()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    }

    async function saveWorkout() {
        const started = session.current
        if (!started || !profile || savingRequest.current) return
        savingRequest.current = true
        setSaving(true)
        setError('')
        const current = metrics.current
        try {
            const { data } = await api.post<{ session: SavedSession; ai_summary: string[] }>('/workout/session/save', {
                start_time: started.wallClock,
                weight: started.weight,
                ...Object.fromEntries(exercises.filter((id) => id !== 'plank').map((id) => [id + '_reps', current.reps[id] ?? 0])),
                form_score: current.formScore,
                consistency: current.consistency,
                cadence: current.cadence,
                tracking: {
                    version: profile.version,
                    session_id: started.id,
                    elapsed_ms: Math.floor(finishedAt.current - started.startedAt),
                    active_ms: Object.fromEntries(exercises.map((id) => [id, Math.floor(current.active[id] ?? 0)])),
                    untracked_ms: Math.floor(current.untrackedMs),
                    partial_reps: current.partialReps,
                    form_observed_ms: Math.floor(current.formObservedMs),
                    aligned_ms: Math.floor(current.alignedMs),
                    cue_counts: current.cueCounts,
                    posture: current.posturePayload,
                },
            })
            setSaved(data.session)
            setNotes(data.ai_summary || [])
            void loadHistory()
        } catch (cause) {
            const response = (cause as { response?: { data?: { message?: string; error?: { message?: string } } } }).response?.data
            setError(response?.message ?? response?.error?.message ?? 'Could not save your workout. You can retry.')
        } finally {
            savingRequest.current = false
            setSaving(false)
        }
    }

    function finishWorkout() {
        if (!session.current) return
        finishedAt.current = performance.now()
        finalizeSet(finishedAt.current)
        changePhase('review')
        stopCamera()
        if (activeMs > 0 || Object.values(total.reps).some(Boolean)) void saveWorkout()
    }

    function newWorkout() {
        session.current = undefined
        metrics.current = new WorkoutMetrics()
        resetTracker()
        setSaved(undefined)
        setNotes([])
        setError('')
        changePhase('setup')
    }

    const cameraPrompt = poseState === 'error' ? 'Reopen the camera to retry tracking'
        : poseState === 'loading' ? 'Loading pose tracking…'
            : phase === 'arming' && update?.ready ? 'Hold your starting position'
                : update ? update.prompt : definition.cameraCue
    const holding = exercise === 'plank'
    const hasActivity = activeMs > 0 || Object.values(total.reps).some(Boolean)
    const fullscreenLabel = mode ? 'Exit camera fullscreen' : 'Fullscreen camera'

    return (
        <div className="mx-auto max-w-7xl space-y-5">
            <h1 className="app-page-title flex items-center gap-3 text-3xl font-bold"><Camera className="h-7 w-7 text-primary" />Live Workout</h1>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            {profileError && (
                <div className="flex items-center gap-3 text-sm"><p>Could not load the workout energy profile.</p><Button size="sm" variant="outline" onClick={() => void loadProfile()}>Retry</Button></div>
            )}

            {phase !== 'review' ? (
                <>
                    <Card>
                        <CardContent className="grid gap-4 p-4 sm:grid-cols-3">
                            <div className="space-y-2">
                                <Label htmlFor="liveworkout-exercise-select">Exercise</Label>
                                <select id="liveworkout-exercise-select" value={exercise} disabled={phase !== 'setup'} onChange={(event) => selectExercise(event.target.value as ExerciseId)} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
                                    {exercises.map((id) => <option key={id} value={id}>{WORKOUT_EXERCISES[id].label}</option>)}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="workout-variant">Variation</Label>
                                <select id="workout-variant" value={variant} disabled={phase !== 'setup'} onChange={(event) => selectVariant(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
                                    {Object.entries(definition.variants).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="workout-weight">Body weight (kg)</Label>
                                <Input id="workout-weight" type="number" inputMode="decimal" min={20} max={500} step="any" value={weight} disabled={phase === 'arming' || Boolean(session.current)} onChange={(event) => setWeight(event.target.value)} placeholder="Enter weight" />
                            </div>
                            <p className="text-sm text-muted-foreground sm:col-span-3">{definition.demo} {definition.view}</p>
                        </CardContent>
                    </Card>

                    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
                        <Card className="overflow-hidden">
                            <div
                                ref={stage}
                                role={mode === 'page' ? 'dialog' : 'region'}
                                aria-modal={mode === 'page' ? true : undefined}
                                aria-label="Workout camera"
                                className={`workout-camera-stage bg-zinc-950 text-white ${mode ? 'fixed inset-0 z-[110] h-[100dvh] w-full overflow-hidden' : 'relative aspect-[4/3] max-h-[65vh] min-h-[240px]'}`}
                            >
                                <div className="absolute inset-0 -scale-x-100">
                                    <video ref={setVideo} muted playsInline className="h-full w-full object-contain" />
                                    {video && camera === 'on' && <WorkoutPoseOverlay video={video} identity={localIdentity} frames={frames} highlightedJoint={update?.correction} technique={update?.technique} />}
                                </div>
                                {camera !== 'on' && (
                                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4">
                                        <VideoOff className="h-9 w-9 text-zinc-300" />
                                        <Button onClick={() => void openCamera()} disabled={camera === 'opening'}>{camera === 'opening' ? 'Opening camera…' : 'Check camera'}</Button>
                                    </div>
                                )}
                                {camera === 'on' && (
                                    <div className="workout-camera-overlay pointer-events-none absolute inset-x-0 top-0 z-10 grid items-start gap-2 p-2 sm:gap-3 sm:p-3">
                                        <div role="group" aria-label="Workout metrics" className="min-w-0 max-w-full justify-self-start rounded-lg bg-zinc-950 px-3 py-2 text-left ring-1 ring-white/20 [grid-area:metrics]">
                                            <p className="break-words text-sm font-semibold text-zinc-200 sm:text-base">{definition.label}</p>
                                            <p className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5">
                                                <span className={`font-bold leading-none tabular-nums ${mode ? 'text-[clamp(2.25rem,8cqi,6rem)]' : 'text-[clamp(2rem,7cqi,3.5rem)]'}`}>
                                                    {holding ? (exerciseActiveMs / 1000).toFixed(1) : reps}
                                                </span>
                                                <span className="text-sm font-semibold text-zinc-200">{holding ? 's hold' : reps === 1 ? 'rep' : 'reps'}</span>
                                            </p>
                                            {profile && <p className="mt-1 flex items-center gap-1.5 whitespace-nowrap text-xs font-medium tabular-nums text-zinc-200 sm:text-sm" title="Estimated active calories">
                                                <Flame className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />{calories.toFixed(1)} kcal est.
                                            </p>}
                                        </div>
                                        <div role="status" aria-atomic="true" className="min-w-0 justify-self-center text-center [grid-area:cue]">
                                            {cameraPrompt && (
                                                <div className="rounded-lg bg-zinc-950 px-3 py-2 ring-1 ring-white/20 sm:px-4">
                                                    <p className={`font-semibold leading-tight ${mode ? 'text-[clamp(1.125rem,2.6cqi,2rem)]' : 'text-base sm:text-xl'} ${update?.correction ? 'text-amber-200' : 'text-white'}`}>{cameraPrompt}</p>
                                                    {countdownSeconds !== null && <p className="mt-1 text-4xl font-bold leading-none tabular-nums sm:text-5xl"><span className="sr-only">Starting in </span>{countdownSeconds}</p>}
                                                </div>
                                            )}
                                        </div>
                                        <span role="status" className="sr-only">{phase === 'recording' && 'Set in progress'}</span>
                                        <Button
                                            ref={fullscreenButton}
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            aria-label={fullscreenLabel}
                                            title={fullscreenLabel}
                                            onClick={() => void toggleFullscreen()}
                                            className="pointer-events-auto h-11 w-11 justify-self-end border border-white/25 bg-zinc-950 text-white hover:bg-zinc-800 hover:text-white [grid-area:fullscreen]"
                                        >
                                            {mode ? <Minimize className="h-5 w-5" aria-hidden="true" /> : <Maximize className="h-5 w-5" aria-hidden="true" />}
                                        </Button>
                                    </div>
                                )}
                            </div>
                            <CardContent className="flex flex-wrap items-center gap-2 p-4">
                                {phase === 'recording'
                                    ? <Button onClick={pauseSet}>End set</Button>
                                    : phase === 'arming' ? <Button variant="outline" onClick={pauseSet}>Cancel start</Button>
                                        : <Button onClick={startSet} disabled={!canStartSet}><Play className="mr-2 h-4 w-4" />Start set</Button>}
                                {session.current && <Button variant="outline" onClick={finishWorkout}>Finish workout</Button>}
                                {camera === 'on' && <Button variant="ghost" onClick={stopCamera}>Turn camera off</Button>}
                                {voice.available && (
                                    <label className="ml-auto flex items-center gap-2 text-sm">
                                        <input type="checkbox" checked={voice.enabled} onChange={(event) => voice.setVoiceEnabled(event.target.checked)} />Voice cues
                                    </label>
                                )}
                                {import.meta.env.DEV && phase === 'setup' && isPilotExercise(exercise) && (
                                    <div className="flex w-full flex-wrap items-center gap-3 border-t border-border pt-3 text-xs text-muted-foreground">
                                        <label className="flex items-center gap-2"><input type="checkbox" checked={captureNextSet} onChange={event => setCaptureNextSet(event.target.checked)} /> Capture next set for replay (landmarks only)</label>
                                        {sampleReady && <Button variant="outline" size="sm" onClick={downloadSample}>Download sample</Button>}
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        <Card className="h-fit">
                            <CardHeader><CardTitle className="text-lg">Workout totals</CardTitle></CardHeader>
                            <CardContent className="space-y-4 text-sm">
                                <p className="flex items-center gap-2"><Flame className="h-4 w-4 text-primary" /><strong>{calories.toFixed(1)} kcal</strong> estimated active</p>
                                <p className="flex items-center gap-2"><Clock3 className="h-4 w-4 text-primary" /><strong>{displayTime(activeMs)}</strong> active time</p>
                                <p className="flex items-center gap-2"><Target className="h-4 w-4 text-primary" /><strong>{total.partialReps}</strong> partial movements</p>
                                {total.sides[exercise] && <p>{total.sides[exercise]?.left} left · {total.sides[exercise]?.right} right</p>}
                                {update?.technique && <WorkoutTechnique technique={update.technique} />}
                                {!update?.technique && total.formObservedMs > 0 && <p>Observed alignment <strong>{total.formScore}%</strong></p>}
                                {total.cadence > 0 && <p className="flex items-center gap-2"><Activity className="h-4 w-4 text-primary" /><strong>{total.cadence}</strong> reps/min</p>}
                                {total.untrackedMs >= 1000 && <p className="text-muted-foreground">{displayTime(total.untrackedMs)} out of view or untracked</p>}
                            </CardContent>
                        </Card>
                    </div>
                </>
            ) : (
                <Card>
                    <CardHeader><CardTitle>Workout summary</CardTitle></CardHeader>
                    <CardContent className="space-y-4">
                        <p><strong>{(saved?.total_calories ?? calories).toFixed(1)} kcal</strong> estimated active · {displayTime(activeMs)} active</p>
                        <ul className="space-y-1 text-sm">
                            {exercises.filter((id) => total.reps[id] || total.active[id]).map((id) => (
                                <li key={id}>{WORKOUT_EXERCISES[id].label} · {id === 'plank' ? ((total.active[id] ?? 0) / 1000).toFixed(1) + ' s hold' : (total.reps[id] ?? 0) + ' reps'}</li>
                            ))}
                        </ul>
                        <WorkoutTechniqueSummary metrics={total} />
                        {notes.length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{notes.map((note) => <li key={note}>{note}</li>)}</ul>}
                        {saving && <p role="status">Saving workout…</p>}
                        {saved && <p role="status" className="text-sm text-primary">Workout saved.</p>}
                        {import.meta.env.DEV && sampleReady && <Button variant="outline" onClick={downloadSample}>Download tracking sample</Button>}
                        {hasActivity && !saved && !saving && <Button onClick={() => void saveWorkout()}>Retry save</Button>}
                        <Button variant="outline" onClick={newWorkout} disabled={saving}>New workout</Button>
                    </CardContent>
                </Card>
            )}

            {history.length > 0 && (
                <Card>
                    <CardHeader><CardTitle className="text-lg">Recent sessions</CardTitle></CardHeader>
                    <CardContent>
                        <ul className="divide-y">
                            {history.map((item) => (
                                <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                                    <div><p className="font-medium">{item.exercises_done.split(',').map((id) => WORKOUT_EXERCISES[id.trim() as ExerciseId]?.label ?? id.trim()).filter(Boolean).join(', ') || 'Workout'}</p>
                                        <p className="text-muted-foreground">{item.session_date} · {item.total_reps} reps{item.plank_seconds > 0 ? ' · ' + Math.round(item.plank_seconds) + ' s hold' : ''}</p></div>
                                    <span>{item.total_calories.toFixed(1)} kcal · {item.tracking ? 'estimated active' : 'legacy estimate'}</span>
                                </li>
                            ))}
                        </ul>
                    </CardContent>
                </Card>
            )}
        </div>
    )
}
