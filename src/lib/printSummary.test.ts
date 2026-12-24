import { describe, expect, it } from 'vitest'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import { CARD_PRESETS, calculateGrid, calculateTightGrid, PAPER } from './geometry.ts'
import { layoutDuplexPages, layoutPrintAndGlue } from './layout.ts'
import {
  describeLayout,
  previewPages,
  summarizeAllModes,
  summarizePrint,
  type PrintMode,
} from './printSummary.ts'
import {
  cardCollectionLabel,
  printSummaryLabels,
} from './printSummaryLabels.ts'
import type { Card } from '../types.ts'

function makeCard(id: string, quantity = 1, backSrc?: string): Card {
  return {
    id,
    bleedMode: 'IMAGE',
    frontProcessedSrc: `front-${id}`,
    frontCrop: { x: 0, y: 0, width: 750, height: 1050 },
    backProcessedSrc: backSrc,
    backCrop: backSrc ? { x: 0, y: 0, width: 750, height: 1050 } : undefined,
    frontBackground: { enabled: false, color: '#ffffff' },
    backBackground: { enabled: false, color: '#ffffff' },
    bleedColor: '#ffffff',
    quantity,
  }
}

function input(
  presetName: string,
  paperName: 'LETTER' | 'A4',
  mode: PrintMode,
  cards = [makeCard('card-1')],
  pieceOrientation: 'AUTO' | 'UPRIGHT' | 'ROTATED' = 'AUTO',
) {
  return { cards, presetName, paperName, mode, pieceOrientation }
}

describe('summarizePrint', () => {
  it.each([
    ['POKER', 8, 8, 4, 4],
    ['BRIDGE', 8, 9, 6, 6],
    ['MINI', 16, 16, 12, 12],
    ['TAROT', 4, 4, 4, 4],
  ])(
    'uses the real grids for %s on Letter and A4',
    (presetName, letterGlue, a4Glue, letterDuplex, a4Duplex) => {
      expect(
        summarizePrint(input(presetName, 'LETTER', 'ONE_SIDE_GLUE')).cardsPerPage,
      ).toBe(letterGlue)
      expect(
        summarizePrint(input(presetName, 'A4', 'ONE_SIDE_GLUE')).cardsPerPage,
      ).toBe(a4Glue)
      expect(
        summarizePrint(input(presetName, 'LETTER', 'TWO_SIDES_HAND')).cardsPerPage,
      ).toBe(letterDuplex)
      expect(
        summarizePrint(input(presetName, 'A4', 'TWO_SIDES_HAND')).cardsPerPage,
      ).toBe(a4Duplex)
    },
  )

  it('counts PDF pages, sheets, and cards on the final front page', () => {
    const cards = [makeCard('poker', 52)]
    const glue = summarizePrint(input('POKER', 'LETTER', 'ONE_SIDE_GLUE', cards))
    const duplex = summarizePrint(input('POKER', 'LETTER', 'TWO_SIDES_HAND', cards))

    expect(glue).toMatchObject({ cardsPerPage: 8, pages: 7, sheets: 7, lastPageCards: 4 })
    expect(glue.lastPagePieces).toBe(4)
    expect(duplex).toMatchObject({
      cardsPerPage: 4,
      pages: 26,
      sheets: 13,
      lastPageCards: 4,
      lastPagePieces: 4,
    })
  })

  it('counts card faces on the final glue page and cards on the final duplex page', () => {
    const cards = [makeCard('poker', 52, 'back-poker')]
    const glue = summarizePrint(input('POKER', 'LETTER', 'ONE_SIDE_GLUE', cards))
    const duplex = summarizePrint(input('POKER', 'LETTER', 'TWO_SIDES_HAND', cards))

    expect(glue).toMatchObject({
      cardsPerPage: 8,
      pages: 13,
      lastPagePieces: 8,
    })
    expect(printSummaryLabels(glue, 52, 'en')).toMatchObject({
      secondCount: '13',
      secondLabel: 'pages for 52 cards',
      modeLine: 'Up to 8 card faces per page. 13 pages.',
    })
    expect(duplex).toMatchObject({
      cardsPerPage: 4,
      sheets: 13,
      lastPagePieces: 4,
    })
    expect(printSummaryLabels(duplex, 52, 'en')).toMatchObject({
      secondCount: '13',
      secondLabel: 'sheets for 52 cards',
      modeLine: '4 cards per page. 13 sheets.',
    })
  })

  it('returns zero pages and zero last-page cards for empty decks', () => {
    const result = summarizePrint(input('POKER', 'LETTER', 'ONE_SIDE_GLUE', []))
    expect(result).toMatchObject({
      pages: 0,
      sheets: 0,
      lastPageCards: 0,
      lastPagePieces: 0,
    })
    expect(result.cardsPerPage).toBeGreaterThan(0)
  })

  it('honors card quantities and the tight-grid orientation override', () => {
    const cards = [makeCard('poker', 5)]
    expect(
      summarizePrint(input('POKER', 'LETTER', 'ONE_SIDE_GLUE', cards)).lastPageCards,
    ).toBe(5)
    expect(
      summarizePrint(input('POKER', 'LETTER', 'ONE_SIDE_GLUE', cards, 'UPRIGHT')),
    ).toMatchObject({ cardsPerPage: 6, rotated: false })
    expect(
      summarizePrint(input('POKER', 'LETTER', 'ONE_SIDE_GLUE', cards, 'ROTATED')),
    ).toMatchObject({ cardsPerPage: 8, rotated: true })
  })

  it('uses the Cricut template for machine cutting', () => {
    const summaries = summarizeAllModes({
      cards: [makeCard('poker', 5)],
      presetName: 'POKER',
      paperName: 'LETTER',
      pieceOrientation: 'ROTATED',
    })
    expect(summaries.TWO_SIDES_MACHINE).toMatchObject({
      cardsPerPage: 4,
      pages: 4,
      sheets: 2,
      lastPageCards: 1,
      columns: 2,
      rows: 2,
      rotated: false,
    })
  })

  it('has no machine pages without a template', () => {
    expect(
      summarizePrint(input('POKER', 'A4', 'TWO_SIDES_MACHINE', [makeCard('poker', 5)])),
    ).toMatchObject({ cardsPerPage: 0, pages: 0, sheets: 0 })
  })

  it('draws registration marks on machine fronts only', () => {
    const [front, back] = previewPages(
      input('BRIDGE', 'LETTER', 'TWO_SIDES_MACHINE', [makeCard('bridge', 2)]),
    )
    expect(front!.marks).toContain('M')
    expect(back!.marks).toBeUndefined()
  })
})

describe('previewPages', () => {
  it('uses print-and-glue placement geometry and reports copy ranges', () => {
    const cards = [makeCard('first', 3, 'back-first'), makeCard('second', 2)]
    const grid = calculateTightGrid({
      paper: PAPER.LETTER,
      card: CARD_PRESETS.POKER,
    })
    const actualPages = layoutPrintAndGlue(cards, grid)
    const pages = previewPages(input('POKER', 'LETTER', 'ONE_SIDE_GLUE', cards))

    expect(pages).toHaveLength(actualPages.length)
    expect(pages[0]).toMatchObject({
      pageNumber: 1,
      firstCardNumber: 1,
      lastCardNumber: 5,
    })
    expect(pages[0].placements).toEqual(
      actualPages[0].placements.map((placement) => ({
        cardId: placement.cardId,
        x: placement.x,
        y: placement.y,
        width: placement.width,
        height: placement.height,
        side: placement.side.toUpperCase(),
        paintedBleed: placement.paintedBleed,
      })),
    )
  })

  it('returns front and mirrored back pages in PDF order', () => {
    const cards = [makeCard('first', 5, 'back-first')]
    const grid = calculateGrid({ paper: PAPER.LETTER, card: CARD_PRESETS.POKER })
    const pairs = layoutDuplexPages(cards, grid, { offsetX: 0, offsetY: 0 })
    const pages = previewPages(input('POKER', 'LETTER', 'TWO_SIDES_HAND', cards))

    expect(pages).toHaveLength(pairs.length * 2)
    expect(pages.map(({ pageNumber }) => pageNumber)).toEqual([1, 2, 3, 4])
    expect(pages[0]?.placements[0]?.side).toBe('FRONT')
    expect(pages[1]?.placements[0]?.side).toBe('BACK')
    expect(pages[1]?.placements).toEqual(
      pairs[0]?.back.map((placement) => ({
        cardId: placement.cardId,
        x: placement.x,
        y: placement.y,
        width: placement.width,
        height: placement.height,
        side: 'BACK',
      })),
    )
    expect(pages[0]).toMatchObject({ firstCardNumber: 1, lastCardNumber: 4 })
    expect(pages[1]).toMatchObject({ firstCardNumber: 1, lastCardNumber: 4 })
    expect(pages[2]).toMatchObject({ firstCardNumber: 5, lastCardNumber: 5 })
  })

  it('returns no pages for an empty deck', () => {
    expect(previewPages(input('POKER', 'LETTER', 'TWO_SIDES_MACHINE', []))).toEqual([])
  })

  it.each(['LETTER', 'A4'] as const)(
    'creates one preview drawing per PDF page on %s paper',
    (paperName) => {
      const cards = [makeCard('poker', 54)]
      for (const mode of ['ONE_SIDE_GLUE', 'TWO_SIDES_HAND'] as const) {
        const printInput = input('POKER', paperName, mode, cards)
        const summary = summarizePrint(printInput)
        expect(previewPages(printInput)).toHaveLength(summary.pages)
      }
    },
  )

  it('creates 28 two-sided drawings for 54 cards on Letter paper', () => {
    const printInput = input(
      'POKER',
      'LETTER',
      'TWO_SIDES_HAND',
      [makeCard('poker', 54)],
    )
    expect(summarizePrint(printInput).pages).toBe(28)
    expect(previewPages(printInput)).toHaveLength(28)
  })
})

describe('describeLayout', () => {
  it('uses English messages and locale-aware number formatting', () => {
    const summary = summarizePrint(input('POKER', 'LETTER', 'ONE_SIDE_GLUE'))
    const translate = createTranslator(en, 'en')

    expect(
      describeLayout(summary, {
        locale: 'en',
        paperName: 'LETTER',
        translate,
      }),
    ).toBe('Letter paper. Print and glue. Cards turned to landscape, 2 columns by 4 rows.')
  })
})

describe('printSummaryLabels', () => {
  it('formats card and copy counts with singular and plural labels', () => {
    expect(cardCollectionLabel(1, 1, 'en')).toBe('1 card, 1 copy in total')
    expect(cardCollectionLabel(52, 60, 'en')).toBe(
      '52 cards, 60 copies in total',
    )
  })

  it('uses card faces and pages for glue and cards and sheets for duplex', () => {
    const glue = summarizePrint(input('POKER', 'LETTER', 'ONE_SIDE_GLUE'))
    const hand = summarizePrint(input('POKER', 'LETTER', 'TWO_SIDES_HAND'))
    const machine = summarizePrint(input('POKER', 'LETTER', 'TWO_SIDES_MACHINE'))

    expect(printSummaryLabels(glue, 52, 'en')).toMatchObject({
      firstCount: '8',
      firstLabel: 'card faces per page',
      secondLabel: 'page for 52 cards',
      modeLine: 'Up to 8 card faces per page. 1 page.',
    })
    expect(printSummaryLabels(hand, 52, 'en')).toMatchObject({
      firstLabel: 'cards per page',
      secondLabel: 'sheet for 52 cards',
      modeLine: '4 cards per page. 1 sheet.',
    })
    expect(printSummaryLabels(machine, 52, 'en').modeLine).toBe(
      'Includes marks and a cut file. 4 cards per page.',
    )
  })
})
