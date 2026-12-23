import { describe, expect, it } from 'vitest'
import { createCard } from './cardOps.ts'
import { commit, createHistory, fillHistory, undo, type HistorySettings } from './history.ts'
import { parseProject, serializeProject } from './project.ts'
import {
  cropRenders,
  DEFAULT_DECK_NAME,
  fromProjectFile,
  isNewEmptyDeck,
  sameDeckContent,
  toProjectFile,
  type DeckSnapshot,
} from './savedDeck.ts'
import type { Card } from '../types.ts'

const settings: HistorySettings = {
  presetName: 'POKER',
  paperName: 'LETTER',
  exportMode: 'DUPLEX',
  printMode: 'TWO_SIDES_DENSE',
  pieceOrientation: 'AUTO',
}
const crop = { x: 1, y: 2, width: 30, height: 40 }
const card: Card = { ...createCard('a'), frontSrc: 'blob:front', frontCrop: crop }
const deck: DeckSnapshot = { cards: [card], settings, deckName: 'Mine' }

describe('saved deck', () => {
  it('ignores processed pictures', () => {
    const processed = { ...deck, cards: [{ ...card, frontProcessedSrc: 'blob:done' }] }
    expect(sameDeckContent(deck, processed)).toBe(true)
  })

  it('sees each kind of edit', () => {
    for (const change of [
      { deckName: 'Other' },
      { settings: { ...settings, printMode: 'TWO_SIDES_HAND' as const } },
      { cards: [{ ...card, quantity: 0 }] },
      { cards: [{ ...card, frontCrop: { ...crop, x: 2 } }] },
      { cards: [{ ...card, frontBackground: { enabled: true, color: '#000000' } }] },
    ]) {
      expect(sameDeckContent(deck, { ...deck, ...change })).toBe(false)
    }
  })

  it('knows the new empty deck', () => {
    const empty = { cards: [createCard('b')], settings, deckName: DEFAULT_DECK_NAME }
    expect(isNewEmptyDeck(empty)).toBe(true)
    expect(isNewEmptyDeck({ ...empty, deckName: 'Mine' })).toBe(false)
    expect(isNewEmptyDeck(deck)).toBe(false)
  })

  it('keeps the print mode and the name in a project', () => {
    const file = toProjectFile(deck)
    const parsed = parseProject(serializeProject(file.settings, deck.cards, file.deckName))
    expect(parsed.ok && parsed.project.settings.printMode).toBe('TWO_SIDES_DENSE')
    expect(parsed.ok && parsed.project.deckName).toBe('Mine')
    expect(parsed.ok && parsed.project.settings.exportMode).toBe('DUPLEX')
  })

  it('renders a shared picture once and fills every history step', () => {
    const copy = { ...card, id: 'b' }
    const renders = cropRenders([card, copy])
    expect(renders).toHaveLength(1)

    let history = createHistory({ cards: [card], settings })
    history = commit(history, { cards: [card, copy], settings }, { now: 0 })
    const filled = fillHistory(history, renders[0]!, 'blob:done')

    expect(filled.present.cards.map((item) => item.frontProcessedSrc)).toEqual([
      'blob:done',
      'blob:done',
    ])
    expect(undo(filled).present.cards[0]!.frontProcessedSrc).toBe('blob:done')
  })

  it('opens an old project as accurate and rejects an unknown card size', () => {
    const file = toProjectFile(deck)
    delete file.settings.printMode
    delete file.deckName

    expect(fromProjectFile(file).settings.printMode).toBe('TWO_SIDES_HAND')
    expect(fromProjectFile(file).deckName).toBe(DEFAULT_DECK_NAME)
    expect(() =>
      fromProjectFile({ ...file, settings: { ...file.settings, presetName: 'HUGE' } }),
    ).toThrow()
  })

})
