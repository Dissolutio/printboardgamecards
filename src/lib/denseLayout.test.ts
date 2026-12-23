import { describe, expect, it } from 'vitest'
import { CARD_PRESETS, DEFAULT_BLEED, PAPER } from './geometry.ts'
import {
  calculateDenseGrid,
  denseCutMarks,
  layoutDensePages,
  offersDense,
} from './denseLayout.ts'
import type { Placement } from './layout.ts'
import type { Card } from '../types.ts'

const card: Card = {
  id: 'card-1',
  bleedMode: 'IMAGE',
  frontBackground: { enabled: true, color: '#ff0000' },
  backBackground: { enabled: false, color: '#ffffff' },
  bleedColor: '#ffffff',
  quantity: 18,
}
const none = { offsetX: 0, offsetY: 0 }
const poker = CARD_PRESETS.POKER

function trim({ x, y, width, height, edges }: Placement) {
  return {
    x: x + edges!.left,
    y: y + edges!.top,
    width: width - edges!.left - edges!.right,
    height: height - edges!.top - edges!.bottom,
  }
}

describe('dense layout', () => {
  it.each([
    ['POKER', 'LETTER', 9],
    ['POKER', 'A4', 9],
    ['BRIDGE', 'LETTER', 9],
    ['BRIDGE', 'A4', 9],
    ['MINI', 'LETTER', 16],
  ] as const)('fits %s on %s paper: %i cards', (preset, paper, count) => {
    const grid = calculateDenseGrid(PAPER[paper], CARD_PRESETS[preset])

    expect(grid.cols * grid.rows).toBe(count)
    expect(offersDense(PAPER[paper], CARD_PRESETS[preset])).toBe(true)
  })

  it.each(['LETTER', 'A4'] as const)('is not offered for Tarot on %s', (paper) => {
    expect(offersDense(PAPER[paper], CARD_PRESETS.TAROT)).toBe(false)
  })

  it('makes cards touch exactly and paints bleed only outside', () => {
    const [page] = layoutDensePages([card], PAPER.LETTER, poker, none)
    const trims = page!.front.map(trim)

    expect(trims).toHaveLength(9)
    expect(trims[1]!.x).toBeCloseTo(trims[0]!.x + poker.width)
    expect(trims[3]!.y).toBeCloseTo(trims[0]!.y + poker.height)
    for (const rect of trims) {
      expect(rect.width).toBeCloseTo(poker.width)
      expect(rect.height).toBeCloseTo(poker.height)
    }
    expect(page!.front[4]!.edges).toEqual({ left: 0, top: 0, right: 0, bottom: 0 })
    expect(page!.front[0]!.edges).toEqual({
      left: DEFAULT_BLEED, top: DEFAULT_BLEED, right: 0, bottom: 0,
    })
    // No painted area covers the inside of another card.
    page!.front.forEach((painted, index) => {
      trims.forEach((other, otherIndex) => {
        if (index === otherIndex) return
        const overlapX =
          Math.min(painted.x + painted.width, other.x + other.width) -
          Math.max(painted.x, other.x)
        const overlapY =
          Math.min(painted.y + painted.height, other.y + other.height) -
          Math.max(painted.y, other.y)
        expect(Math.min(overlapX, overlapY)).toBeLessThan(1e-6)
      })
    })
  })

  it('paints bleed next to an empty cell, on both sides', () => {
    const [page] = layoutDensePages(
      [{ ...card, quantity: 4 }],
      PAPER.LETTER,
      poker,
      none,
    )

    expect(page!.front[3]!.edges).toMatchObject({ right: DEFAULT_BLEED, bottom: DEFAULT_BLEED })
    expect(page!.front[1]!.edges!.bottom).toBe(DEFAULT_BLEED)
    expect(page!.front[0]!.edges!.bottom).toBe(0)
    expect(page!.back[3]).toMatchObject({ col: 2, row: 1 })
    expect(page!.back[3]!.edges).toMatchObject({ left: DEFAULT_BLEED, right: DEFAULT_BLEED })
  })

  it('mirrors backs by column and moves only the backs, as one block', () => {
    const plain = layoutDensePages([card], PAPER.LETTER, poker, none)
    const moved = layoutDensePages([card], PAPER.LETTER, poker, {
      offsetX: 5,
      offsetY: -7,
    })

    expect(plain).toHaveLength(2)
    expect(moved[0]!.front).toEqual(plain[0]!.front)
    moved[0]!.back.forEach((placement, index) => {
      expect(placement.col).toBe(2 - plain[0]!.front[index]!.col)
      expect(placement.x).toBeCloseTo(plain[0]!.back[index]!.x - 5)
      expect(placement.y).toBeCloseTo(plain[0]!.back[index]!.y - 7)
    })
  })

  it('marks every cut line outside the block', () => {
    const [page] = layoutDensePages([card], PAPER.LETTER, poker, none)
    const marks = denseCutMarks(page!.front)
    const trims = page!.front.map(trim)

    // Four lines each way, with a mark at both ends.
    expect(marks).toHaveLength(16)
    for (const mark of marks) {
      for (const rect of trims) {
        const inside =
          mark.left < rect.x + rect.width - 0.5 &&
          mark.left + mark.width > rect.x + 0.5 &&
          mark.top < rect.y + rect.height - 0.5 &&
          mark.top + mark.height > rect.y + 0.5
        expect(inside).toBe(false)
      }
    }
  })
})
