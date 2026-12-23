import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import DeckFooter from './DeckFooter.tsx'
import type { ModeSummary } from '../lib/printSummary.ts'

const summary: ModeSummary = {
  mode: 'TWO_SIDES_HAND',
  cardsPerPage: 4,
  pages: 2,
  sheets: 1,
  lastPageCards: 4,
  lastPagePieces: 4,
  columns: 2,
  rows: 2,
  rotated: false,
}

describe('DeckFooter', () => {
  it('shows the ready state when every card can print', () => {
    const markup = renderToStaticMarkup(
      <DeckFooter summary={summary} missingFrontCount={0} disabled={false} onPrint={() => {}} />,
    )

    expect(markup).toContain('1 sheet of paper')
    expect(markup).toContain('Ready to print')
    expect(markup).not.toMatch(/<button[^>]*\sdisabled(?:\s|=|>)/)
  })

  it('shows the missing-front state when a card cannot print', () => {
    const markup = renderToStaticMarkup(
      <DeckFooter summary={summary} missingFrontCount={3} disabled={false} onPrint={() => {}} />,
    )

    expect(markup).toContain('3 cards need a front')
  })

  it('keeps the print dialog open to cards that are all at 0', () => {
    const markup = renderToStaticMarkup(
      <DeckFooter
        summary={{ ...summary, sheets: 0 }}
        missingFrontCount={0}
        disabled={false}
        allZero
        onPrint={() => {}}
      />,
    )

    expect(markup).toContain('No cards are set to print')
    expect(markup).not.toContain('Ready to print')
    expect(markup).not.toMatch(/<button[^>]*\sdisabled(?:\s|=|>)/)
  })

  it('disables printing when the summary has no sheets', () => {
    const markup = renderToStaticMarkup(
      <DeckFooter
        summary={{ ...summary, sheets: 0 }}
        missingFrontCount={1}
        disabled={false}
        onPrint={() => {}}
      />,
    )

    expect(markup).toMatch(/<button[^>]*disabled=""/)
  })
})
