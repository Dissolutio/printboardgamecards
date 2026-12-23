import { calibrationMarks } from './calibration.ts'
import {
  calibrationScaleGaugeY,
  calibrationScaleY,
  cornerLabelBoxes,
  foldGuideXs,
  fullWidthScaleTickLength,
  fullWidthScaleTicks,
  trimRects,
  type CornerLabelBox,
} from './calibrationScale.ts'
import { backMarkRects, frontScaleRects, type MarkRect } from './calibrationMarkShapes.ts'
import { CORNERS, type Corner } from './calibrationWizard.ts'
import { calculateGrid, mmToPt, type Point, type Size } from './geometry.ts'

export type CornerPicture = {
  front: MarkRect[]
  labels: CornerLabelBox[]
  /** Drawn around the back mark, which is at 0, 0 before it is moved. */
  back: MarkRect[]
}

function moveRect(rect: MarkRect, origin: Point): MarkRect {
  return { ...rect, left: rect.left - origin.x, top: rect.top - origin.y }
}

/**
 * One corner of the calibration page as seen from the front, in points, with
 * the front mark at 0, 0.
 */
export function cornerPicture(paper: Size, card: Size, corner: Corner): CornerPicture {
  const grid = calculateGrid({ paper, card })
  const noCorrection = { offsetX: 0, offsetY: 0 }
  const index = CORNERS.indexOf(corner)
  const mark = calibrationMarks(grid, paper, noCorrection).front[index]

  // The four edges of the card outline that meet at this mark.
  const row = index < 2 ? 0 : grid.rows - 1
  const col = index % 2 === 0 ? 0 : grid.cols - 1
  const trim = trimRects(grid, card, noCorrection, 'front')[row * grid.cols + col]
  const line = 0.25
  const outline: MarkRect[] = [
    { ...trim, height: line },
    { ...trim, top: trim.top + trim.height - line, height: line },
    { ...trim, width: line },
    { ...trim, left: trim.left + trim.width - line, width: line },
  ]

  // The long scale of the front page has two fold lines near the page edges.
  const scaleY = calibrationScaleY({ paper, grid, cardSize: card, backOffsetY: 0 })
  const gaugeY = calibrationScaleGaugeY({ paper, grid, cardSize: card, backOffsetY: 0 })
  const folds: MarkRect[] =
    scaleY === null || gaugeY === null
      ? []
      : Object.values(foldGuideXs(paper.width)).map((x) => ({
          left: x - 0.25,
          top: scaleY - mmToPt(3),
          width: 0.5,
          height: paper.height - scaleY + mmToPt(3),
        }))

  // Both pages have the long scale. It reaches the corner of tall cards.
  const scale: MarkRect[] = []
  if (scaleY !== null) {
    const ticks = fullWidthScaleTicks(paper.width)
    const start = ticks[0].xPt!
    scale.push({
      left: start,
      top: scaleY - 0.15,
      width: ticks.at(-1)!.xPt! - start,
      height: 0.3,
    })
    for (const tick of ticks) {
      const length = fullWidthScaleTickLength(tick)
      scale.push({
        left: tick.xPt! - 0.15,
        top: scaleY - length / 2,
        width: 0.3,
        height: length,
      })
    }
  }

  return {
    front: [...frontScaleRects(mark, paper), ...outline, ...folds, ...scale].map((rect) =>
      moveRect(rect, mark),
    ),
    labels: cornerLabelBoxes(mark, paper).map((label) => ({
      ...label,
      left: label.left - mark.x,
      top: label.top - mark.y,
    })),
    back: [...backMarkRects(mark), ...outline, ...scale].map((rect) => moveRect(rect, mark)),
  }
}
