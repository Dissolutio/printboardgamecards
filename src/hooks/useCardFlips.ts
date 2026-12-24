import { useState } from 'react'
import {
  deckSide,
  flipAll,
  flipCard,
  initialFlipState,
  pruneFlips,
  type TurnDirection,
} from '../lib/cardFlip.ts'
import type { Card, CardSide } from '../types.ts'

/** Which side each card shows. This is only for the view and is never saved. */
export function useCardFlips(cards: Card[], deckVersion: number) {
  const [stored, setStored] = useState(() => ({
    flips: initialFlipState(),
    deckVersion,
  }))
  const cardIds = cards.map((card) => card.id)

  // Adjust during render, so that stale ids are never used.
  if (stored.deckVersion !== deckVersion) {
    setStored({ flips: initialFlipState(stored.flips.side), deckVersion })
  } else {
    const flips = pruneFlips(stored.flips, cardIds)
    if (flips !== stored.flips) setStored({ flips, deckVersion })
  }

  return {
    flips: stored.flips,
    side: deckSide(stored.flips),
    flip: (cardId: string, direction?: TurnDirection) =>
      setStored((current) => ({
        ...current,
        flips: flipCard(current.flips, cardId, cardIds, direction),
      })),
    setAll: (side: CardSide) =>
      setStored((current) => ({ ...current, flips: flipAll(side) })),
  }
}
