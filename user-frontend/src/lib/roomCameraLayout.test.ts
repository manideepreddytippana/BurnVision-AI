import { describe, expect, it } from 'vitest'
import { CAMERA_ASPECT, CAMERA_GAP, cameraGalleryLayout, containedVideoBounds } from './roomCameraLayout'

describe('workout camera gallery', () => {
    it('sizes the gallery from available space and centers partial rows at the same tile size', () => {
        expect(cameraGalleryLayout(6, 940)).toEqual({ columns: 3, tileWidth: 305 })
        expect(cameraGalleryLayout(3, 780)).toEqual({ columns: 3, tileWidth: 252 })
        expect(cameraGalleryLayout(5, 550)).toEqual({ columns: 2, tileWidth: 269 })
        expect(cameraGalleryLayout(2, 375)).toEqual({ columns: 1, tileWidth: 375 })
    })

    it('fits all cameras in landscape and portrait fullscreen', () => {
        for (const { width, height } of [{ width: 1240, height: 700 }, { width: 376, height: 650 }]) {
            const { columns, tileWidth } = cameraGalleryLayout(6, width, height)
            const rows = Math.ceil(6 / columns)
            expect(tileWidth).toBeGreaterThan(0)
            expect(columns * tileWidth + (columns - 1) * CAMERA_GAP).toBeLessThanOrEqual(width)
            expect(rows * tileWidth / CAMERA_ASPECT + (rows - 1) * CAMERA_GAP).toBeLessThanOrEqual(height)
        }
    })

    it('matches the displayed video for a widescreen or portrait camera', () => {
        expect(containedVideoBounds(400, 300, 1280, 720)).toEqual({ x: 0, y: 37.5, width: 400, height: 225 })
        expect(containedVideoBounds(400, 300, 480, 640)).toEqual({ x: 87.5, y: 0, width: 225, height: 300 })
    })
})
