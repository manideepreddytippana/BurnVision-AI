import { expect, it } from 'vitest'
import { encodeRoomPose, POSE_PACKET_BYTES, readRoomPosePoint, type PoseLandmark } from './roomPosePacket'

it('round-trips visible body landmarks and omits points the camera cannot see', () => {
    const points: PoseLandmark[] = []
    points[11] = { x: 0.42, y: 0.55, visibility: 0.92 }
    points[12] = { x: 0.9, y: 0.8, visibility: 0.49 }
    points[13] = { x: 1.01, y: 0.5, visibility: 1 }
    points[32] = { x: 1, y: 0, visibility: 1 }
    const packet = encodeRoomPose(points)
    const view = new DataView(packet.buffer)

    expect(packet.byteLength).toBe(POSE_PACKET_BYTES)
    expect(readRoomPosePoint(view, 11)?.x).toBeCloseTo(0.42, 4)
    expect(readRoomPosePoint(view, 11)?.y).toBeCloseTo(0.55, 4)
    expect(readRoomPosePoint(view, 12)).toBeUndefined()
    expect(readRoomPosePoint(view, 13)).toBeUndefined()
    expect(readRoomPosePoint(view, 14)).toBeUndefined()
    expect(readRoomPosePoint(view, 32)).toEqual({ x: 1, y: 0 })
})
