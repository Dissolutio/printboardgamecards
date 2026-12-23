import { describe, expect, it } from 'vitest'
import { calculateDeckGrid } from './deckGrid.ts'

const phone = { width: 358, height: 600, aspectRatio: 0.714, gap: 4 }
const desktop = { width: 1400, height: 700, aspectRatio: 0.714, gap: 4 }

describe('calculateDeckGrid', () => {
  it.each([1, 2, 9, 52, 54, 200])(
    'sizes %i tiles at phone and desktop widths',
    (tileCount) => {
      const phoneGrid = calculateDeckGrid({ ...phone, tileCount })
      const desktopGrid = calculateDeckGrid({ ...desktop, tileCount })

      expect(phoneGrid.tileWidth).toBeGreaterThanOrEqual(44)
      expect(desktopGrid.tileWidth).toBeGreaterThanOrEqual(44)
      expect(phoneGrid.columns).toBeLessThanOrEqual(tileCount)
      expect(desktopGrid.columns).toBeLessThanOrEqual(tileCount)
    },
  )

  it('fits 53 tiles in seven columns at the minimum width', () => {
    const grid = calculateDeckGrid({ ...phone, tileCount: 53 })

    expect(grid.columns).toBe(7)
    expect(grid.tileWidth).toBeGreaterThanOrEqual(44)
    expect(grid.scrolls).toBe(false)
  })

  it('uses 13 columns for 53 desktop tiles', () => {
    expect(calculateDeckGrid({ ...desktop, tileCount: 53 }).columns).toBe(13)
  })

  it('limits large desktop tiles to 260 pixels', () => {
    const grid = calculateDeckGrid({
      tileCount: 2,
      width: 1400,
      height: 700,
      aspectRatio: 0.714,
      gap: 4,
      maxTileWidth: 260,
    })

    expect(grid.tileWidth).toBe(260)
  })

  it('reports scrolling only when the minimum-width layout exceeds the height', () => {
    expect(calculateDeckGrid({ ...phone, tileCount: 200 }).scrolls).toBe(true)
    expect(calculateDeckGrid({ ...phone, tileCount: 9 }).scrolls).toBe(false)
  })
})
