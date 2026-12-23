import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import PrintSettingsPanel from './PrintSettingsPanel.tsx'
import { summarizeAllModes } from '../lib/printSummary.ts'
import type { Card } from '../types.ts'

const cards: Card[] = [
  {
    id: 'card-1',
    bleedMode: 'IMAGE',
    frontProcessedSrc: '/front.png',
    frontCrop: { x: 0, y: 0, width: 1, height: 1 },
    frontBackground: { enabled: false, color: '#ffffff' },
    backBackground: { enabled: false, color: '#ffffff' },
    bleedColor: '#ffffff',
    quantity: 1,
  },
]

describe('PrintSettingsPanel', () => {
  function renderPanel(
    printMode: 'ONE_SIDE_GLUE' | 'TWO_SIDES_HAND',
    presetName = 'POKER',
    quantity = 1,
  ) {
    const summaries = summarizeAllModes({
      cards: cards.map((card) => ({ ...card, quantity })),
      presetName,
      paperName: 'LETTER',
      pieceOrientation: 'AUTO',
    })
    return renderToStaticMarkup(
      <PrintSettingsPanel
        printMode={printMode}
        pieceOrientation="AUTO"
        summaries={summaries}
        autoSummary={summaries.ONE_SIDE_GLUE}
        disabled={false}
        loadingProject={false}
        onPrintModeChange={() => {}}
        onPieceOrientationChange={() => {}}
      />,
    )
  }

  it('does not offer machine cutting', () => {
    const markup = renderPanel('TWO_SIDES_HAND')

    expect(markup).not.toContain('value="TWO_SIDES_MACHINE"')
    expect(markup).not.toContain('Coming later')
  })

  it('shows card orientation only for print and glue', () => {
    expect(renderPanel('ONE_SIDE_GLUE')).toContain('Card orientation on the page')
    expect(renderPanel('TWO_SIDES_HAND')).not.toContain('Card orientation on the page')
  })

  it('shows sheets and whole numbers of cards for each choice', () => {
    const markup = renderPanel('ONE_SIDE_GLUE', 'POKER', 18)

    expect(markup).toContain('5 sheets, up to 4 cards on each')
    expect(markup).toContain('2 sheets, up to 9 cards on each')
    expect(markup).toContain('up to 8 card faces on each')
  })

  it('lists accurate, then dense, then glue', () => {
    const markup = renderPanel('TWO_SIDES_HAND')
    const order = ['(accurate)', '(dense)', 'glue/cut'].map((text) =>
      markup.indexOf(text),
    )

    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(order[0]).toBeGreaterThan(-1)
  })

  it('hides dense when it does not fit more cards', () => {
    expect(renderPanel('TWO_SIDES_HAND', 'TAROT')).not.toContain('(dense)')
  })
})
