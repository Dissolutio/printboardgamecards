/**
 * Two-sided printing for cutting with a Cricut. Design Space owns the cut job.
 * We print its registration marks where it expects them. All values are in
 * points, from the top left of the page.
 */
import { applyCalibration, DEFAULT_BLEED, PAPER, type Point, type Size } from './geometry.ts'
import { layoutPages, type Calibration, type DuplexPage, type Grid } from './layout.ts'
import type { Card } from '../types.ts'

export type MarkBox = { x: number; y: number; width: number; height: number }

export type CricutTemplate = {
  id: 'poker' | 'bridge'
  card: Size
  /** Outer edges of the registration marks. */
  markBox: MarkBox
  /** Cut line of the top left card. The block is not centered on the page. */
  block: Point
  cols: number
  rows: number
}

/** Measured from PDF files that Design Space made. Letter paper only. */
export const CRICUT_TEMPLATES: readonly CricutTemplate[] = [
  {
    id: 'poker',
    card: { width: 180, height: 252 },
    markBox: { x: 37.5, y: 37.5, width: 429.75, height: 573.75 },
    block: { x: 63.375, y: 63.375 },
    cols: 2,
    rows: 2,
  },
  {
    id: 'bridge',
    card: { width: 162, height: 252 },
    markBox: { x: 36, y: 40.5, width: 539.5, height: 703.2 },
    block: { x: 35.75, y: 130.95 },
    cols: 3,
    rows: 2,
  },
]

/** Space between two cut lines. Two full bleeds meet here. */
export const CRICUT_GAP = 2 * DEFAULT_BLEED
export const CRICUT_MARK_COLOR = '#111111'
/** A button name in Design Space. It is a name, so it is not translated. */
export const DESIGN_SPACE_PRINTED_BUTTON = 'I\u2019ve Already Printed'
const CORNER_RADIUS = 9
const ARM_LENGTH = 72
const ARM_THICKNESS = 4.25
/** The arms of the top left corner start here. A triangle marks the corner. */
const TOP_LEFT_ARM_START = 8.5

export function cricutTemplate(paper: Size, card: Size): CricutTemplate | undefined {
  if (paper.width !== PAPER.LETTER.width || paper.height !== PAPER.LETTER.height) {
    return undefined
  }
  return CRICUT_TEMPLATES.find(
    (template) =>
      template.card.width === card.width && template.card.height === card.height,
  )
}

/** The painted area of every card. Cells touch, because the gap is two bleeds. */
export function cricutGrid(template: CricutTemplate): Grid {
  const { card, block, cols, rows } = template
  const cellW = card.width + CRICUT_GAP
  const cellH = card.height + CRICUT_GAP
  return {
    cols,
    rows,
    cellW,
    cellH,
    gridW: cols * cellW,
    gridH: rows * cellH,
    originX: block.x - DEFAULT_BLEED,
    originY: block.y - DEFAULT_BLEED,
  }
}

/**
 * Fronts sit where Design Space cuts. Each back mirrors around the center of
 * the page, not of the card block. Calibration moves only the backs.
 */
export function layoutCricutPages(
  cards: Card[],
  paper: Size,
  card: Size,
  calibration: Calibration,
): DuplexPage[] {
  const template = cricutTemplate(paper, card)
  if (!template) return []
  return layoutPages(cards, cricutGrid(template)).map(({ placements: front }) => ({
    front,
    back: front.map((placement) => {
      const mirrored = {
        x: paper.width - placement.x - placement.width,
        y: placement.y,
      }
      return {
        ...placement,
        col: template.cols - 1 - placement.col,
        ...applyCalibration(mirrored, calibration).back,
      }
    }),
  }))
}

export type MarkShapes = { rects: MarkBox[]; triangle: Point[] }

/** Four corner brackets. The top left corner has a triangle, apex up. */
export function cricutMarkShapes({ x, y, width, height }: MarkBox): MarkShapes {
  const right = x + width
  const bottom = y + height
  const start = TOP_LEFT_ARM_START
  const length = ARM_LENGTH
  const thick = ARM_THICKNESS
  return {
    rects: [
      { x: x + start, y, width: length - start, height: thick },
      { x, y: y + start, width: thick, height: length - start },
      { x: right - length, y, width: length, height: thick },
      { x: right - thick, y, width: thick, height: length },
      { x, y: bottom - thick, width: length, height: thick },
      { x, y: bottom - length, width: thick, height: length },
      { x: right - length, y: bottom - thick, width: length, height: thick },
      { x: right - thick, y: bottom - length, width: thick, height: length },
    ],
    triangle: [
      { x: x + thick / 2, y },
      { x: x + thick, y: y + thick },
      { x, y: y + thick },
    ],
  }
}

const number = (value: number) => String(Math.round(value * 1000) / 1000)

/** All marks as one SVG path, for the PDF and for the page drawings. */
export function cricutMarkPath(markBox: MarkBox): string {
  const { rects, triangle } = cricutMarkShapes(markBox)
  return [
    ...rects.map(
      ({ x, y, width, height }) =>
        `M${number(x)} ${number(y)}H${number(x + width)}V${number(y + height)}H${number(x)}Z`,
    ),
    `M${triangle.map(({ x, y }) => `${number(x)} ${number(y)}`).join('L')}Z`,
  ].join('')
}

export function cricutBlockSize({ card, cols, rows }: CricutTemplate): Size {
  return {
    width: cols * card.width + (cols - 1) * CRICUT_GAP,
    height: rows * card.height + (rows - 1) * CRICUT_GAP,
  }
}

function roundedRect(x: number, y: number, { width, height }: Size): string {
  const r = CORNER_RADIUS
  const arc = `A${r} ${r} 0 0 1 `
  const right = x + width
  const bottom = y + height
  return (
    `M${x + r} ${y}H${right - r}${arc}${right} ${y + r}` +
    `V${bottom - r}${arc}${right - r} ${bottom}` +
    `H${x + r}${arc}${x} ${bottom - r}` +
    `V${y + r}${arc}${x + r} ${y}Z`
  )
}

/** The cut lines that the person uploads to Design Space one time. */
export function cricutSetupSvg(template: CricutTemplate): string {
  const { card, cols, rows } = template
  const { width, height } = cricutBlockSize(template)
  const path = Array.from({ length: cols * rows }, (_, index) =>
    roundedRect(
      (index % cols) * (card.width + CRICUT_GAP),
      Math.floor(index / cols) * (card.height + CRICUT_GAP),
      card,
    ),
  ).join('')
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="${width / 72}in" ` +
    `height="${height / 72}in" viewBox="0 0 ${width} ${height}">` +
    `<path d="${path}" fill="#FF00FF"/></svg>\n`
  )
}

export function cricutSetupFileName(template: CricutTemplate): string {
  return `cricut-setup-${template.id}-${template.cols * template.rows}.svg`
}
