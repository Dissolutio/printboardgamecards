import type { Card, CardSide } from '../types.ts'

const SIDE_KEYS = {
  front: ['frontSrc', 'frontCrop', 'frontBackground', 'bleedMode', 'bleedColor'],
  back: ['backSrc', 'backCrop', 'backBackground', 'bleedMode', 'bleedColor'],
} as const

// The sides on which the person can see a difference. Crop renders are ignored.
export function changedSides(before: Card, after: Card): CardSide[] {
  return (['front', 'back'] as const).filter((side) =>
    SIDE_KEYS[side].some(
      (key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]),
    ),
  )
}

// A colour picker sends many changes while it is dragged.
export function onlyColorChanged(before: Card, after: Card): boolean {
  const withoutColors = (card: Card): Card => ({
    ...card,
    bleedColor: '',
    frontBackground: { ...card.frontBackground, color: '' },
    backBackground: { ...card.backBackground, color: '' },
  })
  return (
    changedSides(before, after).length > 0 &&
    changedSides(withoutColors(before), withoutColors(after)).length === 0
  )
}
