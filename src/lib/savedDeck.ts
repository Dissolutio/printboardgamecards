import { toSavedCard, PROJECT_VERSION, type ProjectFile } from './project.ts'
import type { HistorySettings } from './history.ts'
import { createCard } from './cardOps.ts'
import { isBlankDeck } from './selection.ts'
import { CARD_PRESETS } from './geometry.ts'
import { printModeFor } from './printMode.ts'
import type { BleedMode, Card, CardSide, PixelCropRect } from '../types.ts'

export const DEFAULT_DECK_NAME = 'Untitled deck'

/** Everything that the automatic save keeps. */
export type DeckSnapshot = {
  cards: Card[]
  settings: HistorySettings
  deckName: string
}

const CARD_FIELDS = [
  'id',
  'bleedMode',
  'frontSrc',
  'backSrc',
  'frontIsVector',
  'backIsVector',
  'bleedColor',
  'quantity',
] as const

function sameCrop(left?: PixelCropRect, right?: PixelCropRect): boolean {
  if (!left || !right) return left === right
  return (
    left.x === right.x &&
    left.y === right.y &&
    left.width === right.width &&
    left.height === right.height
  )
}

function sameCard(left: Card, right: Card): boolean {
  return (
    left === right ||
    (CARD_FIELDS.every((field) => left[field] === right[field]) &&
      sameCrop(left.frontCrop, right.frontCrop) &&
      sameCrop(left.backCrop, right.backCrop) &&
      left.frontBackground.enabled === right.frontBackground.enabled &&
      left.frontBackground.color === right.frontBackground.color &&
      left.backBackground.enabled === right.backBackground.enabled &&
      left.backBackground.color === right.backBackground.color)
  )
}

/**
 * True when both decks save to the same data. Processed pictures are not saved,
 * so they do not count. Picture URLs compare as whole strings, which is fast
 * for the same string.
 */
export function sameDeckContent(left: DeckSnapshot, right: DeckSnapshot): boolean {
  return (
    left.deckName === right.deckName &&
    left.settings.presetName === right.settings.presetName &&
    left.settings.paperName === right.settings.paperName &&
    left.settings.exportMode === right.settings.exportMode &&
    left.settings.printMode === right.settings.printMode &&
    left.settings.pieceOrientation === right.settings.pieceOrientation &&
    left.cards.length === right.cards.length &&
    left.cards.every((card, index) => sameCard(card, right.cards[index]!))
  )
}

export function toProjectFile({ cards, settings, deckName }: DeckSnapshot): ProjectFile {
  return {
    version: PROJECT_VERSION,
    settings: { ...settings },
    deckName,
    cards: cards.map(toSavedCard),
  }
}

/** A saved project as the app shows it. Throws for an unknown card size. */
export function fromProjectFile({ cards, settings, deckName }: ProjectFile): DeckSnapshot {
  const { presetName } = settings
  if (!Object.hasOwn(CARD_PRESETS, presetName)) throw new Error('Unknown card size.')
  return {
    cards: cards.length > 0 ? cards : [createCard('card-1')],
    settings: {
      ...settings,
      presetName: presetName as keyof typeof CARD_PRESETS,
      printMode: printModeFor(settings.exportMode, settings.printMode),
    },
    deckName: deckName ?? DEFAULT_DECK_NAME,
  }
}

/** The deck that the app opens with when nothing is saved. */
export function emptyDeck(): DeckSnapshot {
  return {
    cards: [createCard('card-1')],
    settings: {
      presetName: 'POKER',
      paperName: 'LETTER',
      exportMode: 'DUPLEX',
      printMode: 'TWO_SIDES_HAND',
      pieceOrientation: 'AUTO',
    },
    deckName: DEFAULT_DECK_NAME,
  }
}

/** The deck that "New empty deck" makes. It is not kept in storage. */
export function isNewEmptyDeck(snapshot: DeckSnapshot): boolean {
  return snapshot.deckName === DEFAULT_DECK_NAME && isBlankDeck(snapshot.cards)
}

export type CropRender = {
  side: CardSide
  source: string
  crop: PixelCropRect
  bleedMode: BleedMode
}

/** One entry for each different processed picture that the deck needs. */
export function cropRenders(cards: Card[]): CropRender[] {
  const renders = new Map<string, CropRender>()
  for (const card of cards) {
    for (const side of ['front', 'back'] as const) {
      const source = side === 'front' ? card.frontSrc : card.backSrc
      const crop = side === 'front' ? card.frontCrop : card.backCrop
      if (!source || !crop) continue
      const key = [side, card.bleedMode, crop.x, crop.y, crop.width, crop.height, source].join(' ')
      renders.set(key, { side, source, crop, bleedMode: card.bleedMode })
    }
  }
  return [...renders.values()]
}

/** Gives the picture to each card that waits for this crop of this source. */
export function fillCards(cards: Card[], render: CropRender, url: string): Card[] {
  const { side, source, crop, bleedMode } = render
  const sourceKey = side === 'front' ? 'frontSrc' : 'backSrc'
  const cropKey = side === 'front' ? 'frontCrop' : 'backCrop'
  const processedKey = side === 'front' ? 'frontProcessedSrc' : 'backProcessedSrc'
  let changed = false
  const next = cards.map((card) => {
    if (
      card[processedKey] ||
      card[sourceKey] !== source ||
      card.bleedMode !== bleedMode ||
      !sameCrop(card[cropKey], crop)
    ) {
      return card
    }
    changed = true
    return { ...card, [processedKey]: url }
  })
  return changed ? next : cards
}
