import { mmToPt, type Point, type Size } from './geometry.ts'
import { cornerScaleTicks, foldGuideXs } from './calibrationScale.ts'

/**
 * The black rectangles of one corner mark, in page points, for the on-screen
 * picture. A test checks that the calibration PDF draws the same rectangles.
 */
export type MarkRect = {
  left: number
  top: number
  width: number
  height: number
}

export const MARK_LINE_PT = 0.25
const FOLD_LINE_HALF_PT = 0.25

function horizontalLine(centerX: number, centerY: number, length: number): MarkRect {
  return {
    left: centerX - length / 2,
    top: centerY - MARK_LINE_PT / 2,
    width: length,
    height: MARK_LINE_PT,
  }
}

function verticalLine(centerX: number, centerY: number, length: number): MarkRect {
  return {
    left: centerX - MARK_LINE_PT / 2,
    top: centerY - length / 2,
    width: MARK_LINE_PT,
    height: length,
  }
}

/** The front scale. It leaves room for the fold lines of the long page scale. */
export function frontScaleRects(mark: Point, paper: Size): MarkRect[] {
  const halfLength = mmToPt(5)
  const foldXs = foldGuideXs(paper.width)
  const folds = [foldXs.left, foldXs.right]
  const baseline = folds
    .filter((x) => x > mark.x - halfLength && x < mark.x + halfLength)
    .reduce(
      (segments, foldX) => {
        const current = segments.pop()!
        if (foldX - FOLD_LINE_HALF_PT > current.left) {
          segments.push({
            left: current.left,
            width: foldX - FOLD_LINE_HALF_PT - current.left,
          })
        }
        if (current.left + current.width > foldX + FOLD_LINE_HALF_PT) {
          segments.push({
            left: foldX + FOLD_LINE_HALF_PT,
            width: current.left + current.width - (foldX + FOLD_LINE_HALF_PT),
          })
        }
        return segments
      },
      [{ left: mark.x - halfLength, width: halfLength * 2 }],
    )

  const rects: MarkRect[] = baseline.map((segment) => ({
    ...segment,
    top: mark.y - MARK_LINE_PT / 2,
    height: MARK_LINE_PT,
  }))
  rects.push(verticalLine(mark.x, mark.y, halfLength * 2))

  for (const tick of cornerScaleTicks()) {
    const offset = tick.offsetPt ?? 0
    const length = tick.mm === 0 ? 6 : tick.kind === 'mid' ? 4 : 2
    const tickX = mark.x + offset
    if (!folds.some((foldX) => Math.abs(foldX - tickX) < 0.375)) {
      rects.push(verticalLine(tickX, mark.y, length))
    }
    if (
      !folds.some(
        (foldX) =>
          foldX > mark.x - length / 2 - FOLD_LINE_HALF_PT &&
          foldX < mark.x + length / 2 + FOLD_LINE_HALF_PT,
      )
    ) {
      rects.push(horizontalLine(mark.x, mark.y + offset, length))
    }
  }

  // The small cross at the centre.
  rects.push(horizontalLine(mark.x, mark.y, 6), verticalLine(mark.x, mark.y, 6))
  return rects
}

/** The back mark: a long cross, a small cross, and a square. */
export function backMarkRects(mark: Point): MarkRect[] {
  const arm = mmToPt(6)
  const half = 2
  const square: MarkRect[] = [
    { left: mark.x - half, top: mark.y - half, width: half * 2, height: MARK_LINE_PT },
    { left: mark.x - half, top: mark.y + half - MARK_LINE_PT, width: half * 2, height: MARK_LINE_PT },
    { left: mark.x - half, top: mark.y - half, width: MARK_LINE_PT, height: half * 2 },
    { left: mark.x + half - MARK_LINE_PT, top: mark.y - half, width: MARK_LINE_PT, height: half * 2 },
  ]
  return [
    horizontalLine(mark.x, mark.y, arm * 2),
    verticalLine(mark.x, mark.y, arm * 2),
    horizontalLine(mark.x, mark.y, 6),
    verticalLine(mark.x, mark.y, 6),
    ...square,
  ]
}
