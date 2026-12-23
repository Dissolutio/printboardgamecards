import { describe, expect, it, vi } from 'vitest'
import {
  deckMenuActions,
  invokeDeckMenuAction,
  type DeckMenuHandlers,
} from './deckMenuActions.ts'

describe('invokeDeckMenuAction', () => {
  it.each(deckMenuActions)('calls the %s handler', (action) => {
    const handlers: DeckMenuHandlers = {
      newDeck: vi.fn(),
      starterDeck: vi.fn(),
      openProject: vi.fn(),
      saveProject: vi.fn(),
      redo: vi.fn(),
      alignPrinter: vi.fn(),
      adjustPdf: vi.fn(),
      help: vi.fn(),
    }

    invokeDeckMenuAction(action, handlers)

    expect(handlers[action]).toHaveBeenCalledOnce()
    for (const key of deckMenuActions) {
      if (key !== action) expect(handlers[key]).not.toHaveBeenCalled()
    }
  })
})
