import type { Card } from '../types.ts'
import { hasPrintableFront } from './piece.ts'

export function addCard(cards: Card[], card: Card): Card[] {
  return [...cards, card]
}

export function duplicateCard(cards: Card[], cardId: string, duplicateId: string): Card[] {
  const index = cards.findIndex((card) => card.id === cardId)
  if (index === -1) throw new RangeError(`Card not found: ${cardId}`)

  return [
    ...cards.slice(0, index + 1),
    { ...cards[index], id: duplicateId },
    ...cards.slice(index + 1),
  ]
}

export function deleteCard(cards: Card[], cardId: string): Card[] {
  return cards.filter((card) => card.id !== cardId)
}

export function totalCopies(cards: Card[]): number {
  return cards.reduce((total, card) => total + card.quantity, 0)
}

export function stepQuantity(quantity: number, direction: -1 | 1): number {
  return Math.max(0, quantity + direction)
}

export const MAX_COPIES = 999

export function clampQuantity(quantity: number): number {
  return Math.min(MAX_COPIES, Math.max(0, Math.round(quantity)))
}

/**
 * One step of the minus button. A held button stops at 1, so that only a
 * separate press takes a card off the pages.
 */
export function minusStep(quantity: number, repeated: boolean): number {
  return repeated && quantity <= 1 ? quantity : clampQuantity(quantity - 1)
}

/** Cards that could print but are set to 0 copies. */
export function notPrintingCards(cards: Card[]): Card[] {
  return cards.filter((card) => card.quantity === 0 && hasPrintableFront(card))
}

/** Cards that the person wants to print but that have no front. */
export function needsFrontCount(cards: Card[]): number {
  return cards.filter((card) => card.quantity > 0 && !hasPrintableFront(card))
    .length
}

export function quantityLabel(quantity: number): string {
  return `${quantity} ${quantity === 1 ? 'copy' : 'copies'}`
}
