import { describe, expect, it } from 'vitest'
import { cropForMode, framingForCrop, matchingMode } from './cropFraming.ts'

const image = { width: 1200, height: 800 }
const area = { width: 180, height: 252 }

describe('crop framing', () => {
  it('covers the area with Fill and shows the whole picture with Fit', () => {
    const fill = cropForMode('FILL', image, area)
    expect(fill.height).toBe(800)
    expect(fill.width).toBeLessThan(1200)
    const fit = cropForMode('FIT', image, area)
    expect(fit.width).toBe(1200)
    expect(fit.y).toBeLessThan(0)
  })

  it('names the matching mode, or none', () => {
    expect(matchingMode(cropForMode('FIT', image, area), image, area)).toBe('FIT')
    expect(matchingMode(cropForMode('FILL', image, area), image, area)).toBe('FILL')
    expect(matchingMode({ x: 10, y: 10, width: 100, height: 140 }, image, area)).toBeUndefined()
    expect(matchingMode(undefined, image, area)).toBeUndefined()
  })

  it('converts a stored crop to a position and zoom', () => {
    const framing = framingForCrop(
      { x: 300, y: 0, width: 600, height: 800 },
      { width: 300, naturalWidth: 1200, naturalHeight: 800 },
      { width: 150, height: 200 },
    )
    expect(framing).toEqual({ x: 0, y: 0, zoom: 1 })
  })
})
