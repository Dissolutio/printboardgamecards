import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import PrintDialog, { PrintWindowSettings } from './PrintDialog.tsx'
import {
  missingCardsWarning,
  printableCopies,
  restoreAlignButtonFocus,
  showCardOrientation,
  twoSidedWindowSetting,
} from '../hooks/printDialogUtils.ts'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import { PAPER } from '../lib/geometry.ts'
import {
  summarizeAllModes,
  summarizePrint,
  type PrintMode,
} from '../lib/printSummary.ts'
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

function renderDialogMarkup({
  cards,
  paperName,
  printMode,
  cardCount,
  missingCardCount = 0,
}: {
  cards: Card[]
  paperName: 'LETTER' | 'A4'
  printMode: PrintMode
  cardCount: number
  missingCardCount?: number
}) {
  const summaries = summarizeAllModes({
    cards,
    presetName: 'POKER',
    paperName,
    pieceOrientation: 'AUTO',
  })

  return renderToStaticMarkup(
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
      printMode={printMode}
      pieceOrientation="AUTO"
      summaries={summaries}
      autoSummary={summaries.ONE_SIDE_GLUE}
      cardCount={cardCount}
      missingCardCount={missingCardCount}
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
      onQuantityChange={() => {}}
    />,
  )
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
      const markup = renderDialogMarkup({
        cards,
        paperName,
        printMode: mode,
        cardCount: quantity,
      })

      expect(summary).toEqual(summaries[mode])
      expect(markup).toContain(translate('print.pageCount', { count: summary.sheets }))
    },
  )

  it('shows a warning only when cards are missing', () => {
    expect(missingCardsWarning(0)).toBeUndefined()
    expect(missingCardsWarning(2)).toBe(
      '2 cards will not print because they need a front.',
    )
  })

  it('shows only printable cards in the sheet count', () => {
    const markup = renderDialogMarkup({
      cards: [
        makeCard(9),
        { ...makeCard(1), id: 'card-2', frontProcessedSrc: undefined },
      ],
      paperName: 'LETTER',
      printMode: 'TWO_SIDES_HAND',
      cardCount: 10,
      missingCardCount: 1,
    })

    expect(markup).toContain('for 9 cards')
    expect(markup).not.toContain('for 10 cards')
  })

  it('shows the two-sided print-window setting as text, not as a switch', () => {
    const markup = renderToStaticMarkup(
      <PrintWindowSettings printMode="TWO_SIDES_HAND" />,
    )

    expect(markup).toContain('On, flip on long edge')
    expect(markup).not.toContain('type="checkbox"')
    expect(twoSidedWindowSetting('TWO_SIDES_HAND')).toBe('On, flip on long edge')
    expect(twoSidedWindowSetting('ONE_SIDE_GLUE')).toBe('Off for gluing')
  })

  it('shows card orientation only for printing one side and gluing', () => {
    expect(showCardOrientation('ONE_SIDE_GLUE')).toBe(true)
    expect(showCardOrientation('TWO_SIDES_HAND')).toBe(false)
  })

  it('does not count missing cards as printable', () => {
    const empty = { ...makeCard(1), frontProcessedSrc: undefined }
    const colorOnly = {
      ...empty,
      quantity: 2,
      frontBackground: { enabled: true, color: '#ff0000' },
    }
    expect(printableCopies([makeCard(9), empty, colorOnly])).toBe(11)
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
