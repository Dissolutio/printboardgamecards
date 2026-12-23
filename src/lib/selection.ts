import { hasBackground } from './piece.ts'
import type { Card } from '../types.ts'

/** A new deck: one card with no picture and no background color. */
export function isBlankDeck(cards: Card[]): boolean {
  const card = cards[0]
  return (
    cards.length === 1 &&
    card !== undefined &&
    !card.frontSrc &&
    !card.backSrc &&
    !hasBackground(card, 'front') &&
    !hasBackground(card, 'back')
  )
}

export function toggleId(ids: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(ids)
  if (!next.delete(id)) next.add(id)
  return next
}

/** Drops ids of cards that are gone. Returns the same set if none are gone. */
export function pruneIds(ids: ReadonlySet<string>, cards: Card[]): ReadonlySet<string> {
  const existing = new Set(cards.map((card) => card.id))
  const kept = [...ids].filter((id) => existing.has(id))
  return kept.length === ids.size ? ids : new Set(kept)
}
