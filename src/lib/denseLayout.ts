import {
  calculateTightGrid,
  DEFAULT_BLEED,
  calculateGrid,
  type Size,
} from './geometry.ts'
import {
  layoutDuplexPages,
  type Calibration,
  type DuplexPage,
  type Placement,
} from './layout.ts'
import type { Card } from '../types.ts'

/** Cards sit edge to edge, upright and centered, inside the printer margin. */
export function calculateDenseGrid(paper: Size, card: Size) {
  return calculateTightGrid({ paper, card, gap: 0, orientation: 'UPRIGHT' })
}

/** Dense printing is only useful when it fits more cards than accurate. */
export function offersDense(paper: Size, card: Size): boolean {
  const dense = calculateDenseGrid(paper, card)
  const accurate = calculateGrid({ paper, card })
  return dense.cols * dense.rows > accurate.cols * accurate.rows
}

/**
 * Paints bleed only on the edges of a card that do not touch another card on
 * the page. Takes placements of trim size and returns painted placements.
 */
function withOuterBleed(placements: Placement[]): Placement[] {
  const occupied = new Set(placements.map(({ row, col }) => `${row} ${col}`))
  const bleedUnless = (row: number, col: number) =>
    occupied.has(`${row} ${col}`) ? 0 : DEFAULT_BLEED

  return placements.map((placement) => {
    const { row, col, x, y, width, height } = placement
    const edges = {
      left: bleedUnless(row, col - 1),
      top: bleedUnless(row - 1, col),
      right: bleedUnless(row, col + 1),
      bottom: bleedUnless(row + 1, col),
    }
    return {
      ...placement,
      x: x - edges.left,
      y: y - edges.top,
      width: width + edges.left + edges.right,
      height: height + edges.top + edges.bottom,
      edges,
    }
  })
}

/** Backs mirror by column. Calibration moves the whole back block. */
export function layoutDensePages(
  cards: Card[],
  paper: Size,
  card: Size,
  calibration: Calibration,
): DuplexPage[] {
  return layoutDuplexPages(
    cards,
    calculateDenseGrid(paper, card),
    calibration,
  ).map(({ front, back }) => ({
    front: withOuterBleed(front),
    back: withOuterBleed(back),
  }))
}

export type CutMark = {
  left: number
  top: number
  width: number
  height: number
}

/**
 * Marks on every shared cut line, only outside the block of cards on the page.
 */
export function denseCutMarks(
  placements: Placement[],
  { offset = 1, length = 6, thickness = 0.5 } = {},
): CutMark[] {
  if (placements.length === 0) return []
  const xs = new Set<number>()
  const ys = new Set<number>()
  const round = (value: number) => Math.round(value * 1000) / 1000
  for (const { x, y, width, height, edges } of placements) {
    xs.add(round(x + (edges?.left ?? 0)))
    xs.add(round(x + width - (edges?.right ?? 0)))
    ys.add(round(y + (edges?.top ?? 0)))
    ys.add(round(y + height - (edges?.bottom ?? 0)))
  }
  const left = Math.min(...xs)
  const right = Math.max(...xs)
  const top = Math.min(...ys)
  const bottom = Math.max(...ys)

  return [
    ...[...xs].flatMap((x) =>
      [top - offset - length, bottom + offset].map((markTop) => ({
        left: x - thickness / 2,
        top: markTop,
        width: thickness,
        height: length,
      })),
    ),
    ...[...ys].flatMap((y) =>
      [left - offset - length, right + offset].map((markLeft) => ({
        left: markLeft,
        top: y - thickness / 2,
        width: length,
        height: thickness,
      })),
    ),
  ]
}
