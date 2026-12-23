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
    conciseModeLine = false,
    handCutFirst = false,
  ) {
    const summaries = summarizeAllModes({
      cards,
      presetName: 'POKER',
      paperName: 'LETTER',
      pieceOrientation: 'AUTO',
    })
    return renderToStaticMarkup(
      <PrintSettingsPanel
        printMode={printMode}
        pieceOrientation="AUTO"
        summaries={summaries}
        autoSummary={summaries.ONE_SIDE_GLUE}
        cardCount={1}
        disabled={false}
        loadingProject={false}
        onPrintModeChange={() => {}}
        onPieceOrientationChange={() => {}}
        conciseModeLine={conciseModeLine}
        handCutFirst={handCutFirst}
      />,
    )
  }

  it('disables machine cutting and identifies it as unavailable', () => {
    const summaries = summarizeAllModes({
      cards,
      presetName: 'POKER',
      paperName: 'LETTER',
      pieceOrientation: 'AUTO',
    })
    const markup = renderToStaticMarkup(
      <PrintSettingsPanel
        printMode="TWO_SIDES_HAND"
        pieceOrientation="AUTO"
        summaries={summaries}
        autoSummary={summaries.ONE_SIDE_GLUE}
        cardCount={1}
        disabled={false}
        loadingProject={false}
        onPrintModeChange={() => {}}
        onPieceOrientationChange={() => {}}
      />,
    )
    const optionIndex = markup.indexOf('value="TWO_SIDES_MACHINE"')
    const inputStart = markup.lastIndexOf('<input', optionIndex)
    const inputEnd = markup.indexOf('>', optionIndex)
    const machineOption = markup.slice(inputStart, inputEnd)

    expect(machineOption).toContain('disabled=""')
    expect(markup).toContain('Coming later')
    expect(markup).not.toContain('cut file')
  })

  it('shows card orientation only for print and glue', () => {
    expect(renderPanel('ONE_SIDE_GLUE')).toContain('Card orientation on the page')
    expect(renderPanel('TWO_SIDES_HAND')).not.toContain('Card orientation on the page')
  })

  it('shows the sheet count and capacity for each print choice', () => {
    const markup = renderPanel('ONE_SIDE_GLUE', true)
    expect(markup).toContain('1 sheet. 4 cards on each, front and back.')
    expect(markup).toContain('1 sheet. 4 cards on each.')
  })

  it('lists hand cutting before print and glue in the print dialog', () => {
    const markup = renderPanel('TWO_SIDES_HAND', true, true)
    expect(markup.indexOf('Print two sides, cut by hand')).toBeLessThan(
      markup.indexOf('Print one side, cut, and glue'),
    )
  })
})
