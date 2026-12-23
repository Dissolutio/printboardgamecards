import { afterEach, describe, expect, it, vi } from 'vitest'
import { CARD_PRESETS, mmToPt, PAPER } from './geometry.ts'
import { cornerPicture } from './calibrationPicture.ts'
import {
  averageReadingMm,
  EMPTY_READINGS,
  loadPrintedSheet,
  readingFor,
  recordPrintedSheet,
  setReading,
  totalCorrection,
} from './calibrationWizard.ts'

const profile = { id: 'a', name: 'A', offsetXmm: -0.5, offsetYmm: 0.3 }
const fallback = { profile, paper: PAPER.LETTER, card: CARD_PRESETS.POKER }

function stubStorage() {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  })
}

afterEach(() => vi.unstubAllGlobals())

describe('corner readings', () => {
  it('lets untouched corners follow the last adjusted corner', () => {
    const first = setReading(EMPTY_READINGS, 'topLeft', { x: 4, y: 2 })
    expect(readingFor(first, 'bottomRight')).toEqual({ x: 4, y: 2 })
    const second = setReading(first, 'bottomRight', { x: 6, y: -2 })
    expect(readingFor(second, 'topRight')).toEqual({ x: 6, y: -2 })
    expect(readingFor(second, 'topLeft')).toEqual({ x: 4, y: 2 })
  })

  it('averages only the adjusted corners', () => {
    expect(averageReadingMm(EMPTY_READINGS)).toEqual({ xMm: 0, yMm: 0 })
    const readings = setReading(
      setReading(EMPTY_READINGS, 'topLeft', { x: 4, y: 2 }),
      'bottomRight',
      { x: 6, y: -2 },
    )
    expect(averageReadingMm(readings)).toEqual({ xMm: 0.5, yMm: 0 })
  })

  it('limits a reading to 10 mm', () => {
    const readings = setReading(EMPTY_READINGS, 'topLeft', { x: 500, y: -500 })
    expect(readingFor(readings, 'topLeft')).toEqual({ x: 100, y: -100 })
  })
})

describe('total correction', () => {
  it('cancels the printer error on top of the correction of the page', () => {
    // The page had -0.5, 0.3. The printer error was +0.9, +0.6.
    expect(totalCorrection(profile, { xMm: 0.4, yMm: 0.9 })).toEqual({
      offsetXmm: -0.9,
      offsetYmm: -0.6,
    })
  })
})

describe('printed sheet record', () => {
  it('keeps the correction of the page when the printer changes later', () => {
    stubStorage()
    recordPrintedSheet(fallback)
    const later = { ...profile, offsetXmm: 2 }
    expect(loadPrintedSheet({ ...fallback, profile: later }).offsetXmm).toBe(-0.5)
  })

  it('uses the selected printer without a record', () => {
    stubStorage()
    expect(loadPrintedSheet(fallback)).toMatchObject({ profileId: 'a', offsetYmm: 0.3 })
  })
})

describe('corner picture', () => {
  it('puts the front and back marks on the same point without a shift', () => {
    for (const corner of ['topLeft', 'bottomRight'] as const) {
      const { front, back } = cornerPicture(PAPER.LETTER, CARD_PRESETS.POKER, corner)
      const longArm = back[0]
      expect(longArm.width).toBeCloseTo(mmToPt(12))
      expect(longArm.left + longArm.width / 2).toBeCloseTo(0)
      expect(front[0].left + front[0].width / 2).toBeCloseTo(0)
    }
  })

  it('draws the card outline toward the inside of the card', () => {
    const topLeft = cornerPicture(PAPER.LETTER, CARD_PRESETS.POKER, 'topLeft')
    const bottomRight = cornerPicture(PAPER.LETTER, CARD_PRESETS.POKER, 'bottomRight')
    const topEdge = (picture: typeof topLeft) =>
      picture.back.find((rect) => rect.width === CARD_PRESETS.POKER.width)
    expect(topEdge(topLeft)?.left).toBeCloseTo(0)
    expect(topEdge(bottomRight)?.left).toBeCloseTo(-CARD_PRESETS.POKER.width)
  })
})
