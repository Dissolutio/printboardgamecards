import { useEffect, useRef, useState } from 'react'
import { changedSides, onlyColorChanged } from '../lib/editChange.ts'
import type { Card, CardSide } from '../types.ts'

const PULSE_MS = 950
const COLOR_SETTLE_MS = 450

// Returns a new non-zero number for a short time after each visible edit,
// undo, or redo. Returns 0 at all other times.
export function useEditPulse({
  active,
  cards,
  selectedId,
  position,
  onEdit,
}: {
  active: boolean
  cards: Card[]
  selectedId: string
  position: number
  onEdit: (sides: CardSide[]) => void
}): number {
  const [pulse, setPulse] = useState(0)
  const previous = useRef({ cards, position })
  const count = useRef(0)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    const before = previous.current
    previous.current = { cards, position }
    if (!active) {
      window.clearTimeout(timer.current)
      return
    }
    const card = cards.find((item) => item.id === selectedId)
    const oldCard = before.cards.find((item) => item.id === selectedId)
    const sides = card && oldCard ? changedSides(oldCard, card) : []
    if (sides.length === 0 && before.position === position) return

    if (sides.length > 0) onEdit(sides)
    window.clearTimeout(timer.current)
    const show = () => {
      count.current += 1
      setPulse(count.current)
      timer.current = window.setTimeout(() => setPulse(0), PULSE_MS)
    }
    const settling = card && oldCard && onlyColorChanged(oldCard, card)
    timer.current = window.setTimeout(show, settling ? COLOR_SETTLE_MS : 0)
  }, [active, cards, selectedId, position, onEdit])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  return active ? pulse : 0
}
