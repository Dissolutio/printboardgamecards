import { DEFAULT_BLEED } from './geometry.ts'
import type { BleedMode } from '../types.ts'

type Rect = { x: number; y: number; width: number; height: number }

export type ArtworkFrame = {
  /** The painted area before rotation. */
  box: Rect
  /** Degrees to turn the box, clockwise, around its center. */
  rotation: 0 | 90
  trim: Rect
  /** Where the processed picture goes. The box clips it. */
  image: Rect
}

/** Mirrors the picture placement that `src/pdf/CardPiece.tsx` prints. */
export function artworkFrame(
  placement: Rect & { paintedBleed?: number },
  bleedMode: BleedMode,
  rotated: boolean,
): ArtworkFrame {
  const width = rotated ? placement.height : placement.width
  const height = rotated ? placement.width : placement.height
  const box = {
    x: placement.x + (placement.width - width) / 2,
    y: placement.y + (placement.height - height) / 2,
    width,
    height,
  }
  const bleed = Math.min(
    placement.paintedBleed ?? DEFAULT_BLEED,
    width / 2,
    height / 2,
  )
  const trim = {
    x: box.x + bleed,
    y: box.y + bleed,
    width: width - 2 * bleed,
    height: height - 2 * bleed,
  }
  const extra = bleedMode === 'IMAGE' ? DEFAULT_BLEED : 0

  return {
    box,
    rotation: rotated ? 90 : 0,
    trim,
    image: {
      x: trim.x - extra,
      y: trim.y - extra,
      width: trim.width + 2 * extra,
      height: trim.height + 2 * extra,
    },
  }
}
