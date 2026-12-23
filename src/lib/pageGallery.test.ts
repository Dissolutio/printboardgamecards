import { describe, expect, it } from 'vitest'
import { PAPER } from './geometry.ts'
import {
  anchoredScrollTop,
  galleryMetrics,
  gallerySlots,
  moveSlot,
  visibleRows,
} from './pageGallery.ts'
import type { PreviewPage } from './printSummary.ts'

function pages(cardIds: string[], capacity = 2): PreviewPage[] {
  return Array.from({ length: Math.ceil(cardIds.length / capacity) }, (_, page) => ({
    pageNumber: page + 1,
    firstCardNumber: 1,
    lastCardNumber: 1,
    placements: cardIds
      .slice(page * capacity, (page + 1) * capacity)
      .map((cardId) => ({ cardId, side: 'FRONT' as const, x: 0, y: 0, width: 1, height: 1 })),
  }))
}

describe('gallerySlots', () => {
  it('counts the copies of each card across pages', () => {
    const slots = gallerySlots(pages(['a', 'a', 'a', 'b']))

    expect(slots.all.map(({ copy, pageIndex }) => [copy, pageIndex])).toEqual([
      [0, 0], [1, 0], [2, 1], [0, 1],
    ])
    expect(slots.pageStarts).toEqual([0, 2])
  })
})

describe('galleryMetrics', () => {
  it.each([
    [368, false, 2],
    [368, true, 2],
    [600, false, 3],
    [1020, false, 5],
    [1020, true, 4],
  ])('at %i px, paired %s, shows %i pages in a row', (width, paired, expected) => {
    const metrics = galleryMetrics({ width, paper: PAPER.LETTER, paired })

    expect(metrics.pagesPerRow).toBe(expected)
    expect(metrics.pageWidth * expected).toBeLessThanOrEqual(width)
  })
})

describe('visibleRows', () => {
  it('returns only the rows near the screen', () => {
    expect(
      visibleRows({ scrollTop: 1000, height: 300, rowHeight: 100, rowCount: 200 }),
    ).toEqual({ first: 9, end: 14 })
    expect(
      visibleRows({ scrollTop: 0, height: 300, rowHeight: 100, rowCount: 0 }),
    ).toEqual({ first: 0, end: 0 })
  })
})

describe('anchoredScrollTop', () => {
  const view = { height: 100, rowHeight: 100, pagesPerRow: 1, cardId: 'b' }

  it('follows the tapped card when cards before it move it', () => {
    const before = gallerySlots(pages(['a', 'b'])).all
    const after = gallerySlots(pages(['a', 'a', 'a', 'b'])).all

    expect(
      anchoredScrollTop({ ...view, before, after, scrollTop: 0, anchor: { side: 'FRONT', copy: 0 } }),
    ).toBe(100)
  })

  it('uses the last copy when the tapped copy is removed', () => {
    const before = gallerySlots(pages(['b', 'b', 'b', 'b', 'b'])).all
    const after = gallerySlots(pages(['b', 'b'])).all

    expect(
      anchoredScrollTop({ ...view, before, after, scrollTop: 200, anchor: { side: 'FRONT', copy: 4 } }),
    ).toBe(0)
  })

  it('does not move when the card is not on screen', () => {
    const before = gallerySlots(pages(['a', 'a', 'a', 'a', 'b'])).all

    expect(
      anchoredScrollTop({ ...view, before, after: before.slice(0, 1), scrollTop: 0 }),
    ).toBe(0)
  })
})

describe('moveSlot', () => {
  const slots = gallerySlots(pages(['a', 'a', 'a', 'a', 'a'], 4))

  it('moves by card, by row, and by page', () => {
    expect(moveSlot(slots, 0, 'ArrowRight', 2)).toBe(1)
    expect(moveSlot(slots, 0, 'ArrowLeft', 2)).toBe(0)
    expect(moveSlot(slots, 1, 'ArrowDown', 2)).toBe(3)
    expect(moveSlot(slots, 1, 'PageDown', 2)).toBe(4)
    expect(moveSlot(slots, 0, 'End', 2)).toBe(4)
  })
})
