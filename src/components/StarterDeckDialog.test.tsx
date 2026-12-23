import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import StarterDeckDialog from './StarterDeckDialog.tsx'

describe('summarizeStarterDeck', () => {
  it('uses the print and glue layout for the starter deck', () => {
    const markup = renderToStaticMarkup(
      <StarterDeckDialog
        open
        onClose={() => {}}
        cardSize={{ width: 180, height: 252 }}
        presetName="POKER"
        paperName="LETTER"
        exportMode="PRINT_GLUE"
        pieceOrientation="AUTO"
        disabled={false}
        isLoadingManifest={false}
        isProcessing={false}
        onCreate={async () => true}
      />,
    )

    expect(markup).toContain(
      '52 cards. 104 card sides. 13 pages on Letter. 8 card sides per page.',
    )
  })

  it('uses the duplex layout for the starter deck', () => {
    const markup = renderToStaticMarkup(
      <StarterDeckDialog
        open
        onClose={() => {}}
        cardSize={{ width: 180, height: 252 }}
        presetName="POKER"
        paperName="LETTER"
        exportMode="DUPLEX"
        pieceOrientation="AUTO"
        disabled={false}
        isLoadingManifest={false}
        isProcessing={false}
        onCreate={async () => true}
      />,
    )

    expect(markup).toContain('52 cards. 13 sheets on Letter. 4 cards per page.')
  })
})
