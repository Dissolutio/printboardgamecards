import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import PrintDialog from './PrintDialog.tsx'
import {
  missingCardsWarning,
  restoreAlignButtonFocus,
} from '../hooks/printDialogUtils.ts'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import { PAPER } from '../lib/geometry.ts'
import { summarizeAllModes, summarizePrint } from '../lib/printSummary.ts'
import type { Card } from '../types.ts'

const translate = createTranslator(en, 'en')
const activeProfile = {
  id: 'printer-1',
  name: 'Office printer',
  offsetXmm: 0,
  offsetYmm: 0,
}
const printerProfiles = {
  activeId: activeProfile.id,
  profiles: [activeProfile],
}

function makeCard(quantity: number): Card {
  return {
    id: 'card-1',
    bleedMode: 'IMAGE',
    frontProcessedSrc: '/front.png',
    frontCrop: { x: 0, y: 0, width: 10, height: 10 },
    frontBackground: { enabled: false, color: '#ffffff' },
    backBackground: { enabled: false, color: '#ffffff' },
    bleedColor: '#ffffff',
    quantity,
  }
}

describe('PrintDialog sheet counts', () => {
  it.each(
    (['LETTER', 'A4'] as const).flatMap((paperName) =>
      [1, 9, 52, 54].flatMap((quantity) =>
        (['ONE_SIDE_GLUE', 'TWO_SIDES_HAND'] as const).map((mode) => ({
          paperName,
          quantity,
          mode,
        })),
      ),
    ),
  )(
    'matches summarizePrint for $quantity copies on $paperName in $mode mode',
    ({ paperName, quantity, mode }) => {
      const cards = [makeCard(quantity)]
      const summaries = summarizeAllModes({
        cards,
        presetName: 'POKER',
        paperName,
        pieceOrientation: 'AUTO',
      })
      const summary = summarizePrint({
        cards,
        presetName: 'POKER',
        paperName,
        pieceOrientation: 'AUTO',
        mode,
      })
      const markup = renderToStaticMarkup(
        <PrintDialog
          open
          onClose={() => {}}
          calibrationOpen={false}
          onCalibrationClose={() => {}}
          onCalibrationOpen={() => {}}
          cards={cards}
          paperName={paperName}
          presetName="POKER"
          paper={PAPER[paperName]}
          printMode={mode}
          pieceOrientation="AUTO"
          summaries={summaries}
          autoSummary={summaries.ONE_SIDE_GLUE}
          cardCount={quantity}
          missingCardCount={0}
          disabled={false}
          loadingProject={false}
          isExporting={false}
          activeProfile={activeProfile}
          printerProfiles={printerProfiles}
          onDownloadCalibrationSheet={() => {}}
          onPrintModeChange={() => {}}
          onPaperChange={() => {}}
          onPieceOrientationChange={() => {}}
          onSelectPrinter={() => {}}
          onDownload={() => {}}
          onDownloadDuplex={() => {}}
        />,
      )

      expect(summary).toEqual(summaries[mode])
      expect(markup).toContain(
        translate('print.pageCount', { count: summary.sheets }),
      )
    },
  )

  it('shows a warning only when cards are missing', () => {
    expect(missingCardsWarning(0)).toBeUndefined()
    expect(missingCardsWarning(2)).toBe(
      '2 cards will not print because they need a front.',
    )
  })

  it('returns focus to Align after calibration closes', () => {
    const focus = vi.fn()
    const alignButton = { focus } as unknown as HTMLButtonElement
    let scheduledFrame: FrameRequestCallback | undefined
    const requestFrame = (callback: FrameRequestCallback) => {
      scheduledFrame = callback
      return 1
    }

    restoreAlignButtonFocus(true, () => alignButton, requestFrame)
    expect(focus).not.toHaveBeenCalled()
    scheduledFrame?.(0)
    expect(focus).toHaveBeenCalledOnce()

    restoreAlignButtonFocus(false, () => alignButton, requestFrame)
    expect(focus).toHaveBeenCalledOnce()
  })
})
