import type { AxiosError } from 'axios'
import api from './api'
import { WORKOUT_EXERCISES, type ExerciseId } from '../lib/exerciseTracking'

export type RoomExercise = ExerciseId
export const ROOM_EXERCISES = Object.fromEntries(
    Object.entries(WORKOUT_EXERCISES).map(([exercise, { label }]) => [exercise, label]),
) as Record<RoomExercise, string>

export type RoomGoal = 'calories' | 'reps' | 'hold_seconds'

export interface CreateWorkoutRoom {
    name: string
    exercise: RoomExercise
    max_participants: number
    duration_minutes: number
    target_calories: number
    tracking_version?: number
    goal_type?: RoomGoal
    goal_target?: number
}

export interface WorkoutRoom extends CreateWorkoutRoom {
    id: number
    host_id: number
    status: 'lobby' | 'active' | 'finished' | 'cancelled'
    starts_at: string | null
    ends_at: string | null
    finished_at: string | null
    lobby_expires_at: string
    winner_id: number | null
    revision: number
    server_time: string
    participants: {
        user_id: number
        video_identity: string
        name: string
        joined_at?: string
        reps: number
        active_ms?: number
        calories: number
    }[]
}

export interface RoomInvitation {
    id: number
    name: string
    host_id: number
    message: string
}

export interface RoomVideoCredentials {
    server_url: string
    participant_token: string
}

type RoomResponse = { room: WorkoutRoom }

export interface RoomCalorieStanding {
    user_id: number
    name: string
    calories: number
    rank: number
}

export interface RoomCalorieLeaderboard {
    leaders: RoomCalorieStanding[]
    you: RoomCalorieStanding | null
}

export const roomsAPI = {
    leaderboard: () => api.get<RoomCalorieLeaderboard>('/rooms/leaderboard'),
    list: () => api.get<{ rooms: WorkoutRoom[] }>('/rooms'),
    get: (roomId: number) => api.get<RoomResponse>(`/rooms/${roomId}`),
    create: (data: CreateWorkoutRoom) => api.post<RoomResponse>('/rooms', data),
    join: (roomId: number) => api.post<RoomResponse>(`/rooms/${roomId}/join`),
    leave: (roomId: number) => api.post<RoomResponse>(`/rooms/${roomId}/leave`),
    start: (roomId: number) => api.post<RoomResponse>(`/rooms/${roomId}/start`),
    score: (roomId: number, reps: number, active_ms?: number) => api.post<RoomResponse>(`/rooms/${roomId}/score`, { reps, active_ms }),
    videoToken: (roomId: number) => api.post<RoomVideoCredentials>(`/rooms/${roomId}/video-token`),
}

export function roomGoalValue(room: WorkoutRoom, participant: WorkoutRoom['participants'][number]) {
    if (room.goal_type === 'reps') return participant.reps
    if (room.goal_type === 'hold_seconds') return (participant.active_ms ?? 0) / 1000
    return participant.calories
}

export function roomGoalLabel(room: WorkoutRoom) {
    const unit = room.goal_type === 'reps' ? 'reps' : room.goal_type === 'hold_seconds' ? 's hold' : 'kcal'
    return `${room.goal_target ?? room.target_calories} ${unit}`
}

export function roomError(error: unknown, fallback: string): string {
    const payload = (error as AxiosError<{
        message?: string
        error?: { message?: string; fields?: Record<string, string[]> }
    }>)?.response?.data
    const fieldMessage = Object.entries(payload?.error?.fields ?? {})[0]
    if (fieldMessage) {
        const [field, messages] = fieldMessage
        return `${field.replace(/_/g, ' ')}: ${messages[0]}`
    }
    return payload?.message || payload?.error?.message || fallback
}
