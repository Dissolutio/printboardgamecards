import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import DeckHeader from './DeckHeader.tsx'

function renderHeader(sheets: number) {
  return renderToStaticMarkup(
    <DeckHeader
      projectName="Deck"
      cardCount={1}
      sheets={sheets}
      side="front"
      disabled={false}
      historyDisabled={false}
      canUndo={false}
      canRedo={false}
      onProjectNameChange={() => {}}
      onSideChange={() => {}}
      onUndo={() => {}}
      onRedo={() => {}}
      onOpenSettings={() => {}}
      onOpenPrint={() => {}}
      onNewDeck={() => {}}
      onStarterDeck={() => {}}
      onOpenProject={() => {}}
      onSaveProject={() => {}}
      onAlignPrinter={() => {}}
      onAdjustPdf={() => {}}
      onHelp={() => {}}
    />,
  )
}

describe('DeckHeader print button', () => {
  it('uses the simple print label when there is nothing to print', () => {
    const markup = renderHeader(0)
    const printButton = markup.match(/<button[^>]*>.*?Print.*?<\/button>/)?.[0]

    expect(printButton).toContain('Print')
    expect(printButton).not.toContain('0 sheets')
    expect(printButton).toContain('disabled=""')
  })
})
