export const deckMenuActions = [
  'newDeck',
  'starterDeck',
  'openProject',
  'saveProject',
  'redo',
  'alignPrinter',
  'adjustPdf',
  'help',
] as const

export type DeckMenuAction = (typeof deckMenuActions)[number]
export type DeckMenuHandlers = Record<DeckMenuAction, () => void>

export function invokeDeckMenuAction(
  action: DeckMenuAction,
  handlers: DeckMenuHandlers,
) {
  handlers[action]()
}
