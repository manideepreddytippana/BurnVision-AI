import { PoseLandmarker } from '@mediapipe/tasks-vision'
import browserLoader from '@mediapipe/tasks-vision/vision_wasm_internal.js?url'
import browserBinary from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'
import workerLoader from '@mediapipe/tasks-vision/vision_wasm_module_internal.js?url'
import workerBinary from '@mediapipe/tasks-vision/vision_wasm_module_internal.wasm?url'

const modelAssetPath = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'

export async function createWorkoutPoseModel() {
    const inWorker = typeof document === 'undefined'
    const absolute = (file: string) => new URL(file, globalThis.location.href).href
    const files = {
        wasmLoaderPath: absolute(inWorker ? workerLoader : browserLoader),
        wasmBinaryPath: absolute(inWorker ? workerBinary : browserBinary),
    }
    return PoseLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath, delegate: 'CPU' },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.55,
        minPosePresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
    })
}
