export const CAMERA_GAP = 12
export const CAMERA_ASPECT = 4 / 3

export function cameraGalleryLayout(count: number, width: number, fullscreenHeight?: number) {
    if (count < 1 || width <= 0) return { columns: 1, tileWidth: 0 }
    if (fullscreenHeight === undefined) {
        const threeAcross = (count >= 5 && width >= 660) || (count === 3 && width >= 720)
        const columns = threeAcross ? 3 : width >= 420 && count > 1 ? 2 : 1
        return { columns, tileWidth: Math.floor(Math.min(820, (width - (columns - 1) * CAMERA_GAP) / columns)) }
    }

    let bestWidth = 0
    let bestColumns = 1
    for (let columns = 1; columns <= count; columns += 1) {
        const rows = Math.ceil(count / columns)
        const widthPerTile = (width - (columns - 1) * CAMERA_GAP) / columns
        const heightPerTile = (fullscreenHeight - (rows - 1) * CAMERA_GAP) / rows
        const tileWidth = Math.min(widthPerTile, heightPerTile * CAMERA_ASPECT)
        if (tileWidth > bestWidth) {
            bestWidth = tileWidth
            bestColumns = columns
        }
    }
    return { columns: bestColumns, tileWidth: Math.floor(bestWidth) }
}

export function containedVideoBounds(width: number, height: number, videoWidth: number, videoHeight: number) {
    const scale = Math.min(width / videoWidth, height / videoHeight)
    const fittedWidth = videoWidth * scale
    const fittedHeight = videoHeight * scale
    return {
        x: (width - fittedWidth) / 2,
        y: (height - fittedHeight) / 2,
        width: fittedWidth,
        height: fittedHeight,
    }
}
