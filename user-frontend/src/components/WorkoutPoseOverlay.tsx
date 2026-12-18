import { useEffect, useRef, type RefObject } from 'react'
import { containedVideoBounds } from '../lib/roomCameraLayout'
import { POSE_FRAME_LIFETIME_MS, readRoomPosePoint, type ReceivedPoseFrame } from '../lib/roomPosePacket'
import type { Joint } from '../lib/exerciseTracking'
import type { TechniqueUpdate } from '../lib/postureAssessment'

const BODY_CONNECTIONS = [
    [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
    [15, 17], [15, 19], [15, 21], [17, 19], [16, 18], [16, 20], [16, 22], [18, 20],
    [11, 23], [12, 24], [23, 24], [23, 25], [24, 26], [25, 27], [26, 28],
    [27, 29], [27, 31], [29, 31], [28, 30], [28, 32], [30, 32],
]
const JOINT_POINTS: Record<Joint, readonly number[]> = {
    shoulder: [11, 12], elbow: [13, 14], wrist: [15, 16], hip: [23, 24], knee: [25, 26], ankle: [27, 28],
}

interface WorkoutPoseOverlayProps {
    video: HTMLVideoElement
    identity: string
    frames: RefObject<Map<string, ReceivedPoseFrame>>
    highlightedJoint?: Joint
    technique?: TechniqueUpdate
}

export function WorkoutPoseOverlay({ video, identity, frames, highlightedJoint, technique }: WorkoutPoseOverlayProps) {
    const overlay = useRef<HTMLCanvasElement>(null)
    const highlight = useRef(highlightedJoint)
    highlight.current = highlightedJoint
    const assessment = useRef(technique)
    assessment.current = technique

    useEffect(() => {
        const canvas = overlay.current
        const context = canvas?.getContext('2d')
        if (!canvas || !context) return

        let animation = 0
        let width = 0
        let height = 0
        let ratio = 1
        let redraw = true
        let previousFrame: ReceivedPoseFrame | undefined
        let lastVideoWidth = 0
        let lastVideoHeight = 0
        let lastHighlight: Joint | undefined
        let lastAssessment: TechniqueUpdate | undefined
        const observer = new ResizeObserver(([entry]) => {
            width = entry.contentRect.width
            height = entry.contentRect.height
            ratio = Math.min(window.devicePixelRatio || 1, 2)
            canvas.width = Math.round(width * ratio)
            canvas.height = Math.round(height * ratio)
            redraw = true
        })
        observer.observe(canvas)

        function draw(time: number) {
            animation = requestAnimationFrame(draw)
            if (!canvas || !context || !width || !height) return
            const stored = frames.current?.get(identity)
            const frame = stored && time - stored.receivedAt <= POSE_FRAME_LIFETIME_MS ? stored : undefined
            const { videoWidth, videoHeight } = video
            if (!redraw && frame === previousFrame && videoWidth === lastVideoWidth && videoHeight === lastVideoHeight
                && lastHighlight === highlight.current && lastAssessment === assessment.current) return
            redraw = false
            previousFrame = frame
            lastVideoWidth = videoWidth
            lastVideoHeight = videoHeight
            lastHighlight = highlight.current
            lastAssessment = assessment.current

            context.setTransform(ratio, 0, 0, ratio, 0, 0)
            context.clearRect(0, 0, width, height)
            if (!frame || !videoWidth || !videoHeight) return

            const bounds = containedVideoBounds(width, height, videoWidth, videoHeight)
            const { packet } = frame
            const view = new DataView(packet.buffer, packet.byteOffset, packet.byteLength)
            const points = Array.from({ length: 22 }, (_, index) => {
                const point = readRoomPosePoint(view, index + 11)
                return point && { x: bounds.x + point.x * bounds.width, y: bounds.y + point.y * bounds.height }
            })
            const line = Math.min(4, Math.max(1.5, bounds.width / 180))
            context.beginPath()
            for (const [from, to] of BODY_CONNECTIONS) {
                const first = points[from - 11]
                const second = points[to - 11]
                if (!first || !second) continue
                context.moveTo(first.x, first.y)
                context.lineTo(second.x, second.y)
            }
            context.lineCap = 'round'
            context.lineWidth = line + 2
            context.strokeStyle = '#081b13'
            context.stroke()
            context.lineWidth = line
            context.strokeStyle = lastAssessment ? '#b4c2c9' : '#63f5b6'
            context.stroke()

            const alignment = lastAssessment?.alignment
            const segment = lastAssessment?.highlight ?? (alignment?.status === 'pass' ? alignment.indices : undefined)
            const color = lastAssessment?.highlight ? '#fbbf24' : '#63f5b6'
            if (segment?.length) {
                context.beginPath()
                for (let index = 1; index < segment.length; index++) {
                    const from = points[segment[index - 1] - 11]
                    const to = points[segment[index] - 11]
                    if (!from || !to) continue
                    context.moveTo(from.x, from.y)
                    context.lineTo(to.x, to.y)
                }
                context.strokeStyle = color
                context.lineWidth = line + 1
                context.stroke()
            }
            const target = lastAssessment?.targetLine
            if (target) {
                const from = points[target[0] - 11]
                const to = points[target[1] - 11]
                if (from && to) {
                    context.beginPath()
                    context.setLineDash([8, 6])
                    context.moveTo(from.x, from.y)
                    context.lineTo(to.x, to.y)
                    context.lineWidth = line
                    context.strokeStyle = '#63f5b6'
                    context.stroke()
                    context.setLineDash([])
                }
            }
            for (const [index, point] of points.entries()) {
                if (!point) continue
                const highlighted = lastAssessment ? segment?.includes(index + 11) : lastHighlight && JOINT_POINTS[lastHighlight].includes(index + 11)
                context.beginPath()
                context.arc(point.x, point.y, highlighted ? line + 3 : line + 0.5, 0, 2 * Math.PI)
                context.fillStyle = highlighted ? (lastAssessment ? color : '#fbbf24') : lastAssessment ? '#d7e0e4' : '#d1ffea'
                context.fill()
                context.strokeStyle = '#081b13'
                context.lineWidth = 1
                context.stroke()
            }
        }

        animation = requestAnimationFrame(draw)
        return () => {
            observer.disconnect()
            cancelAnimationFrame(animation)
        }
    }, [frames, identity, video])

    return <canvas ref={overlay} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
}
