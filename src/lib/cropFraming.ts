import type { Size } from './geometry.ts'
import type { PixelCropRect } from '../types.ts'
import { centeredMaximumCrop } from './cropConvert.ts'
import type { Framing } from './cropGesture.ts'

export type FramingMode = 'FIT' | 'FILL'

// FIT shows the whole picture. FILL covers the whole target area.
export function cropForMode(
  mode: FramingMode,
  image: Size,
  area: Size,
): PixelCropRect {
  if (mode === 'FILL') return centeredMaximumCrop(image, area)
  const scale = Math.max(image.width / area.width, image.height / area.height)
  const width = area.width * scale
  const height = area.height * scale
  return {
    x: (image.width - width) / 2,
    y: (image.height - height) / 2,
    width,
    height,
  }
}

export function matchingMode(
  crop: PixelCropRect | undefined,
  image: Size,
  area: Size,
): FramingMode | undefined {
  if (!crop) return undefined
  return (['FILL', 'FIT'] as const).find((mode) => {
    const target = cropForMode(mode, image, area)
    return (['x', 'y', 'width', 'height'] as const).every(
      (key) => Math.abs(target[key] - crop[key]) <= 2,
    )
  })
}

// The react-easy-crop position and zoom that show a stored crop.
export function framingForCrop(
  crop: PixelCropRect,
  media: { width: number; naturalWidth: number; naturalHeight: number },
  frame: Size,
): Framing {
  const displayScale = frame.width / crop.width
  return {
    x: ((media.naturalWidth - crop.width) / 2 - crop.x) * displayScale,
    y: ((media.naturalHeight - crop.height) / 2 - crop.y) * displayScale,
    zoom: displayScale / (media.width / media.naturalWidth),
  }
}

/**
 * The size of the cut line on the screen. The crop area includes the bleed only
 * when the picture extends into it. With a solid color bleed, the crop area is
 * the card itself, so the cut line is the edge of the picture.
 */
export function cutLineSize(frame: Size, area: Size, card: Size): Size {
  return {
    width: (frame.width * card.width) / area.width,
    height: (frame.height * card.height) / area.height,
  }
}
