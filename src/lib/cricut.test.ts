import { describe, expect, it } from 'vitest'
import {
  CRICUT_TEMPLATES,
  cricutGrid,
  cricutMarkPath,
  cricutMarkShapes,
  cricutSetupFileName,
  cricutSetupSvg,
  cricutTemplate,
  layoutCricutPages,
  type MarkBox,
} from './cricut.ts'
import { CARD_PRESETS, DEFAULT_BLEED, mmToPt, PAPER } from './geometry.ts'
import type { Card } from '../types.ts'

// The owner saved Design Space projects from files with exactly this content.
const POKER_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="5.25in" height="7.25in" viewBox="0 0 378 522"><path d="M9 0H171A9 9 0 0 1 180 9V243A9 9 0 0 1 171 252H9A9 9 0 0 1 0 243V9A9 9 0 0 1 9 0ZM207 0H369A9 9 0 0 1 378 9V243A9 9 0 0 1 369 252H207A9 9 0 0 1 198 243V9A9 9 0 0 1 207 0ZM9 270H171A9 9 0 0 1 180 279V513A9 9 0 0 1 171 522H9A9 9 0 0 1 0 513V279A9 9 0 0 1 9 270ZM207 270H369A9 9 0 0 1 378 279V513A9 9 0 0 1 369 522H207A9 9 0 0 1 198 513V279A9 9 0 0 1 207 270Z" fill="#FF00FF"/></svg>\n'
const BRIDGE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="7.25in" height="7.25in" viewBox="0 0 522 522"><path d="M9 0H153A9 9 0 0 1 162 9V243A9 9 0 0 1 153 252H9A9 9 0 0 1 0 243V9A9 9 0 0 1 9 0ZM189 0H333A9 9 0 0 1 342 9V243A9 9 0 0 1 333 252H189A9 9 0 0 1 180 243V9A9 9 0 0 1 189 0ZM369 0H513A9 9 0 0 1 522 9V243A9 9 0 0 1 513 252H369A9 9 0 0 1 360 243V9A9 9 0 0 1 369 0ZM9 270H153A9 9 0 0 1 162 279V513A9 9 0 0 1 153 522H9A9 9 0 0 1 0 513V279A9 9 0 0 1 9 270ZM189 270H333A9 9 0 0 1 342 279V513A9 9 0 0 1 333 522H189A9 9 0 0 1 180 513V279A9 9 0 0 1 189 270ZM369 270H513A9 9 0 0 1 522 279V513A9 9 0 0 1 513 522H369A9 9 0 0 1 360 513V279A9 9 0 0 1 369 270Z" fill="#FF00FF"/></svg>\n'

const none = { offsetX: 0, offsetY: 0 }
const [poker, bridge] = CRICUT_TEMPLATES

function makeCard(quantity: number): Card {
  return {
    id: 'card',
    bleedMode: 'IMAGE',
    frontProcessedSrc: '/front.png',
    frontCrop: { x: 0, y: 0, width: 1, height: 1 },
    frontBackground: { enabled: false, color: '#ffffff' },
    backBackground: { enabled: false, color: '#ffffff' },
    bleedColor: '#ffffff',
    quantity,
  }
}

/** The shortest distance between two rectangles. */
function distance(a: MarkBox, b: MarkBox): number {
  const dx = Math.max(0, a.x - b.x - b.width, b.x - a.x - a.width)
  const dy = Math.max(0, a.y - b.y - b.height, b.y - a.y - a.height)
  return Math.hypot(dx, dy)
}

describe('cricutTemplate', () => {
  it('has templates for Poker and Bridge on Letter paper only', () => {
    expect(cricutTemplate(PAPER.LETTER, CARD_PRESETS.POKER)).toBe(poker)
    expect(cricutTemplate(PAPER.LETTER, CARD_PRESETS.BRIDGE)).toBe(bridge)
    expect(cricutTemplate(PAPER.LETTER, CARD_PRESETS.MINI)).toBeUndefined()
    expect(cricutTemplate(PAPER.LETTER, CARD_PRESETS.TAROT)).toBeUndefined()
    expect(cricutTemplate(PAPER.A4, CARD_PRESETS.POKER)).toBeUndefined()
  })
})

describe('cricutSetupSvg', () => {
  it('matches the files that Design Space projects were made from', () => {
    expect(cricutSetupSvg(poker!)).toBe(POKER_SVG)
    expect(cricutSetupSvg(bridge!)).toBe(BRIDGE_SVG)
    expect(cricutSetupFileName(poker!)).toBe('cricut-setup-poker-4.svg')
    expect(cricutSetupFileName(bridge!)).toBe('cricut-setup-bridge-6.svg')
  })
})

describe('layoutCricutPages', () => {
  it.each([
    [poker!, 63.375, 63.375, 2, 2],
    [bridge!, 35.75, 130.95, 3, 2],
  ])('puts the fronts of $id at the captured place', (template, x, y, cols, rows) => {
    const count = cols * rows
    const [page] = layoutCricutPages([makeCard(count)], PAPER.LETTER, template.card, none)
    const { width, height } = template.card

    expect(page!.front).toHaveLength(count)
    page!.front.forEach((placement, index) => {
      expect(placement.x + DEFAULT_BLEED).toBeCloseTo(x + (index % cols) * (width + 18), 9)
      expect(placement.y + DEFAULT_BLEED).toBeCloseTo(
        y + Math.floor(index / cols) * (height + 18),
        9,
      )
      expect(placement.width).toBe(width + 18)
      expect(placement.height).toBe(height + 18)
      expect(placement.edges).toBeUndefined()
    })
  })

  it.each(CRICUT_TEMPLATES)(
    'mirrors the backs of $id around the page center and moves only them',
    (template) => {
      const cards = [makeCard(template.cols * template.rows + 1)]
      const correction = { offsetX: mmToPt(2), offsetY: mmToPt(-3) }
      const plain = layoutCricutPages(cards, PAPER.LETTER, template.card, none)
      const moved = layoutCricutPages(cards, PAPER.LETTER, template.card, correction)

      expect(plain).toHaveLength(2)
      expect(plain[1]!.back).toHaveLength(1)
      plain.forEach((page, pageIndex) => {
        expect(moved[pageIndex]!.front).toEqual(page.front)
        page.front.forEach((front, index) => {
          const back = page.back[index]!
          // Turned on the long edge, the back lies behind the front.
          expect(PAPER.LETTER.width - back.x - back.width).toBeCloseTo(front.x, 9)
          expect(back.y).toBe(front.y)
          expect(back.col).toBe(template.cols - 1 - front.col)
          const shifted = moved[pageIndex]!.back[index]!
          expect(shifted.x).toBeCloseTo(back.x - correction.offsetX, 9)
          expect(shifted.y).toBeCloseTo(back.y + correction.offsetY, 9)
        })
      })
    },
  )

  it('has no pages without a template', () => {
    expect(layoutCricutPages([makeCard(3)], PAPER.A4, CARD_PRESETS.POKER, none)).toEqual([])
  })
})

describe('registration marks', () => {
  it('draws four corner brackets and a triangle at the top left', () => {
    const { rects, triangle } = cricutMarkShapes(poker!.markBox)

    expect(rects).toHaveLength(8)
    expect(rects[0]).toEqual({ x: 46, y: 37.5, width: 63.5, height: 4.25 })
    expect(rects[2]).toEqual({ x: 395.25, y: 37.5, width: 72, height: 4.25 })
    expect(triangle).toEqual([
      { x: 39.625, y: 37.5 },
      { x: 41.75, y: 41.75 },
      { x: 37.5, y: 41.75 },
    ])
    expect(cricutMarkPath(poker!.markBox)).toContain('M39.625 37.5L41.75 41.75L37.5 41.75Z')
  })

  it.each([
    [poker!, 12.625],
    [bridge!, 9.45],
  ])('keeps the bleed of $id clear of every mark', (template, clearance) => {
    const grid = cricutGrid(template)
    const bleed = { x: grid.originX, y: grid.originY, width: grid.gridW, height: grid.gridH }
    const { rects, triangle } = cricutMarkShapes(template.markBox)
    const corner = {
      x: triangle[2]!.x,
      y: triangle[0]!.y,
      width: triangle[1]!.x - triangle[2]!.x,
      height: triangle[1]!.y - triangle[0]!.y,
    }
    const smallest = Math.min(...[...rects, corner].map((mark) => distance(mark, bleed)))

    expect(smallest).toBeCloseTo(clearance, 3)
  })
})
