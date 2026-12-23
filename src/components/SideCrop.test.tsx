import { describe, expect, it } from 'vitest'
import { seededMissingCrop } from './SideCrop.tsx'

describe('starter deck crop seeding', () => {
  it('creates a centered crop when an image has no saved crop', () => {
    expect(
      seededMissingCrop(
        undefined,
        { naturalWidth: 1200, naturalHeight: 1800 },
        { width: 720, height: 1008 },
      ),
    ).toEqual({ x: 0, y: 60, width: 1200, height: 1680 })
  })

  it('does not replace an existing crop', () => {
    const crop = { x: 12, y: 34, width: 900, height: 1200 }

    expect(
      seededMissingCrop(
        crop,
        { naturalWidth: 1200, naturalHeight: 1800 },
        { width: 720, height: 1008 },
      ),
    ).toBeUndefined()
  })
})
