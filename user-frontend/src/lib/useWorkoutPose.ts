import { useEffect, useRef, useState } from 'react'
import type { TrackingFrame } from './exerciseTracking'
import type { PoseLandmark } from './roomPosePacket'

type PoseState = 'idle' | 'loading' | 'ready' | 'error'
type WorkerMessage = { kind: 'ready' | 'error' | 'pose'; landmarks?: PoseLandmark[]; worldLandmarks?: PoseLandmark[]; timestamp?: number }

export function useWorkoutPose(video: HTMLVideoElement | null, onFrame: (frame: TrackingFrame) => void) {
    const listener = useRef(onFrame)
    listener.current = onFrame
    const [state, setState] = useState<PoseState>('idle')

    useEffect(() => {
        if (!video) {
            setState('idle')
            return
        }
        const source = video
        let stopped = false
        let animation = 0
        let worker: Worker | undefined
        let mainModel: import('@mediapipe/tasks-vision').PoseLandmarker | undefined
        let startingWorker: number | undefined
        let pendingAt: number | undefined
        let pendingExpired = false
        let lastVideoTime = -1
        let lastFrameAt = -Infinity
        let expectedFrameAt = 0
        let frameAspect = 1
        let frameWidth = 0
        let frameHeight = 0
        let loadingMain = false
        setState('loading')

        function clearWorker() {
            window.clearTimeout(startingWorker)
            startingWorker = undefined
            worker?.terminate()
            worker = undefined
        }

        function publish(timestamp: number, landmarks?: PoseLandmark[], worldLandmarks?: PoseLandmark[], trackingIssue?: 'stale') {
            if (!stopped) listener.current({
                timestamp, receivedAt: performance.now(), aspect: frameAspect,
                width: frameWidth, height: frameHeight, landmarks, worldLandmarks,
                modelVersion: 'mediapipe-lite-float16-v1', trackingIssue,
            })
        }

        async function startMain() {
            if (stopped || loadingMain) return
            loadingMain = true
            setState('loading')
            clearWorker()
            pendingAt = undefined
            pendingExpired = false
            try {
                const { createWorkoutPoseModel } = await import('./workoutPoseModel')
                const model = await createWorkoutPoseModel()
                if (stopped) {
                    model.close()
                    return
                }
                mainModel = model
                setState('ready')
                animation = requestAnimationFrame(capture)
            } catch {
                if (!stopped) setState('error')
            }
        }

        function capture(timestamp: number) {
            if (stopped) return
            if (pendingAt !== undefined && timestamp - pendingAt > 1500) {
                publish(timestamp, undefined, undefined, 'stale')
                void startMain()
                return
            }
            if (pendingAt !== undefined && timestamp - pendingAt > 250 && !pendingExpired) {
                // Advancing the clock now clears stale coaching while the
                // worker finishes. Its eventual result must not rewind it.
                pendingExpired = true
                publish(timestamp, undefined, undefined, 'stale')
            }
            if (pendingAt === undefined && timestamp - lastFrameAt >= 55
                && source.readyState >= 2 && source.videoWidth && source.currentTime !== lastVideoTime) {
                lastVideoTime = source.currentTime
                lastFrameAt = timestamp
                frameAspect = source.videoWidth / source.videoHeight
                frameWidth = source.videoWidth
                frameHeight = source.videoHeight
                if (worker) {
                    const target = worker
                    pendingAt = timestamp
                    pendingExpired = false
                    void createImageBitmap(source).then((image) => {
                        if (stopped || worker !== target) image.close()
                        else target.postMessage({ image, timestamp }, [image])
                    }).catch(() => {
                        cancelAnimationFrame(animation)
                        void startMain()
                    })
                } else if (mainModel) {
                    try {
                        const result = mainModel.detectForVideo(source, timestamp)
                        publish(timestamp, result.landmarks[0], result.worldLandmarks[0])
                    } catch {
                        setState('error')
                        publish(timestamp)
                        return
                    }
                }
                expectedFrameAt = timestamp + 350
            } else if (pendingAt === undefined && timestamp >= expectedFrameAt) {
                publish(timestamp, undefined, undefined, 'stale')
                expectedFrameAt = timestamp + 120
            }
            animation = requestAnimationFrame(capture)
        }

        try {
            if (typeof createImageBitmap !== 'function') throw new Error('ImageBitmap unavailable')
            const background = new Worker(new URL('./workoutPose.worker.ts', import.meta.url), { type: 'module' })
            worker = background
            const fallback = () => {
                cancelAnimationFrame(animation)
                void startMain()
            }
            startingWorker = window.setTimeout(fallback, 20000)
            background.onerror = fallback
            background.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
                if (stopped || worker !== background) return
                if (data.kind === 'ready') {
                    window.clearTimeout(startingWorker)
                    setState('ready')
                    animation = requestAnimationFrame(capture)
                } else if (data.kind === 'pose' && pendingAt !== undefined && data.timestamp === pendingAt) {
                    if (!pendingExpired) publish(pendingAt, data.landmarks, data.worldLandmarks)
                    pendingAt = undefined
                } else if (data.kind === 'error') fallback()
            }
        } catch {
            void startMain()
        }
        return () => {
            stopped = true
            cancelAnimationFrame(animation)
            clearWorker()
            mainModel?.close()
        }
    }, [video])

    return video ? state : 'idle'
}
