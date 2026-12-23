import { describe, expect, it } from 'vitest'
import { changedSides, onlyColorChanged } from './editChange.ts'
import type { Card } from '../types.ts'

const card: Card = {
  id: 'a',
  bleedMode: 'IMAGE',
  frontBackground: { enabled: false, color: '#ffffff' },
  backBackground: { enabled: false, color: '#ffffff' },
  bleedColor: '#ffffff',
  quantity: 1,
}

describe('visible edits', () => {
  it('ignores a finished crop render and the copy count', () => {
    expect(
      changedSides(card, { ...card, frontProcessedSrc: 'blob:x', quantity: 4 }),
    ).toEqual([])
  })

  it('names the edited side, and both sides for bleed', () => {
    const crop = { x: 0, y: 0, width: 1, height: 1 }
    expect(changedSides(card, { ...card, backCrop: crop })).toEqual(['back'])
    expect(changedSides(card, { ...card, bleedMode: 'COLOR' })).toEqual(['front', 'back'])
  })

  it('recognizes a change of color only', () => {
    expect(onlyColorChanged(card, { ...card, bleedColor: '#000000' })).toBe(true)
    expect(
      onlyColorChanged(card, {
        ...card,
        frontBackground: { enabled: true, color: '#ffffff' },
      }),
    ).toBe(false)
    expect(onlyColorChanged(card, card)).toBe(false)
  })
})
