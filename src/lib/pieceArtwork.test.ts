import { describe, expect, it } from 'vitest'
import { artworkFrame } from './pieceArtwork.ts'

const placement = { x: 10, y: 20, width: 198, height: 270 }

describe('artworkFrame', () => {
  it('fills the painted area with a picture that includes its bleed', () => {
    const frame = artworkFrame(placement, 'IMAGE', false)

    expect(frame.image).toEqual(placement)
    expect(frame.trim).toEqual({ x: 19, y: 29, width: 180, height: 252 })
  })

  it('keeps the picture inside the trim for a color bleed', () => {
    const frame = artworkFrame(placement, 'COLOR', false)

    expect(frame.image).toEqual(frame.trim)
  })

  it('turns an upright box into a turned placement', () => {
    const frame = artworkFrame(
      { x: 0, y: 0, width: 266, height: 194, paintedBleed: 7 },
      'IMAGE',
      true,
    )

    expect(frame.rotation).toBe(90)
    expect(frame.box).toEqual({ x: 36, y: -36, width: 194, height: 266 })
    expect(frame.image.width).toBe(198)
  })
})

describe('artworkFrame on a dense page', () => {
  it('cuts the picture bleed off on inner edges', () => {
    const frame = artworkFrame(
      {
        x: 0, y: 0, width: 189, height: 252,
        edges: { left: 9, top: 0, right: 0, bottom: 0 },
      },
      'IMAGE',
      false,
    )

    expect(frame.trim).toEqual({ x: 9, y: 0, width: 180, height: 252 })
    expect(frame.box).toEqual({ x: 0, y: 0, width: 189, height: 252 })
    expect(frame.image).toEqual({ x: 0, y: -9, width: 198, height: 270 })
  })
})
