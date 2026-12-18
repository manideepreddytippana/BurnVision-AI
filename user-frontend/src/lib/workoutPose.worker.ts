import { createWorkoutPoseModel } from './workoutPoseModel'

const model = createWorkoutPoseModel()
void model.then(() => self.postMessage({ kind: 'ready' })).catch(() => self.postMessage({ kind: 'error' }))

self.onmessage = (event: MessageEvent<{ image: ImageBitmap; timestamp: number }>) => {
    const { image, timestamp } = event.data
    void model.then((pose) => {
        const result = pose.detectForVideo(image, timestamp)
        self.postMessage({ kind: 'pose', landmarks: result.landmarks[0], worldLandmarks: result.worldLandmarks[0], timestamp })
    }).catch(() => self.postMessage({ kind: 'error' })).finally(() => image.close())
}
