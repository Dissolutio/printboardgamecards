import { useState } from 'react'
import { pruneIds, toggleId } from '../lib/selection.ts'
import type { Card } from '../types.ts'

type SelectionState = {
  active: boolean
  ids: ReadonlySet<string>
  deckVersion: number
}

export function useCardSelection(cards: Card[], deckVersion: number) {
  const [state, setState] = useState<SelectionState>(() => ({
    active: false,
    ids: new Set(),
    deckVersion,
  }))

  // Adjust during render, so that stale ids are never shown.
  if (state.deckVersion !== deckVersion) {
    setState({ active: false, ids: new Set(), deckVersion })
  } else {
    const ids = pruneIds(state.ids, cards)
    if (ids !== state.ids) setState({ ...state, ids })
  }

  function update(active: boolean, ids: ReadonlySet<string>) {
    setState((current) => ({ ...current, active, ids }))
  }

  return {
    active: state.active,
    ids: state.ids,
    start: (cardId?: string) => update(true, new Set(cardId ? [cardId] : [])),
    stop: () => update(false, new Set()),
    toggle: (cardId: string) =>
      setState((current) => ({ ...current, ids: toggleId(current.ids, cardId) })),
    selectAll: () => update(true, new Set(cards.map((card) => card.id))),
    clear: () => update(true, new Set()),
  }
}
