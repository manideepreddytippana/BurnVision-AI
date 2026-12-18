export const ROOM_POSE_TOPIC = 'burnvision.pose.v1'
export const POSE_FRAME_LIFETIME_MS = 750
const BODY_START = 11
const BODY_END = 32
const POINT_BYTES = 4
const COORDINATE_SCALE = 65534
const HIDDEN = 65535
export const POSE_PACKET_BYTES = (BODY_END - BODY_START + 1) * POINT_BYTES

export interface PoseLandmark {
    x: number
    y: number
    z?: number
    visibility?: number
    presence?: number
}

export interface ReceivedPoseFrame {
    packet: Uint8Array
    receivedAt: number
}

export function encodeRoomPose(landmarks: PoseLandmark[]) {
    const packet = new Uint8Array(POSE_PACKET_BYTES)
    const view = new DataView(packet.buffer)
    for (let index = BODY_START; index <= BODY_END; index += 1) {
        const point = landmarks[index]
        const offset = (index - BODY_START) * POINT_BYTES
        const visible = point && (point.visibility ?? 0) >= 0.5
            && point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1
        view.setUint16(offset, visible ? Math.round(point.x * COORDINATE_SCALE) : HIDDEN)
        view.setUint16(offset + 2, visible ? Math.round(point.y * COORDINATE_SCALE) : HIDDEN)
    }
    return packet
}

export function readRoomPosePoint(view: DataView, index: number) {
    const offset = (index - BODY_START) * POINT_BYTES
    const x = view.getUint16(offset)
    const y = view.getUint16(offset + 2)
    if (x === HIDDEN || y === HIDDEN) return undefined
    return { x: x / COORDINATE_SCALE, y: y / COORDINATE_SCALE }
}
