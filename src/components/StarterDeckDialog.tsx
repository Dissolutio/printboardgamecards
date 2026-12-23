import { useState } from 'react'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import { formatNumber } from '../i18n/numbers.ts'
import type { ExportMode, PaperName, PresetName } from '../hooks/useSettings.ts'
import type { PieceOrientation, Size } from '../lib/geometry.ts'
import { summarizePrint } from '../lib/printSummary.ts'
import type { StarterBackChoice } from './StarterDeckPanel.tsx'
import StarterDeckPanel from './StarterDeckPanel.tsx'
import { Dialog } from './Dialog.tsx'

const translate = createTranslator(en, 'en')

function summarizeStarterDeck({
  cardCount,
  presetName,
  paperName,
  exportMode,
  pieceOrientation,
  locale = 'en',
}: {
  cardCount: number
  presetName: PresetName
  paperName: PaperName
  exportMode: ExportMode
  pieceOrientation: PieceOrientation
  locale?: string
}) {
  const summary = summarizePrint({
    cards: [
      {
        id: 'starter-summary',
        frontProcessedSrc: 'starter-summary-front',
        frontCrop: { x: 0, y: 0, width: 1, height: 1 },
        backProcessedSrc: 'starter-summary-back',
        backCrop: { x: 0, y: 0, width: 1, height: 1 },
        bleedMode: 'IMAGE',
        frontBackground: { enabled: false, color: '#ffffff' },
        backBackground: { enabled: false, color: '#ffffff' },
        bleedColor: '#ffffff',
        quantity: cardCount,
      },
    ],
    presetName,
    paperName,
    pieceOrientation,
    mode: exportMode === 'PRINT_GLUE' ? 'ONE_SIDE_GLUE' : 'TWO_SIDES_HAND',
  })

  const text = translate(
    exportMode === 'PRINT_GLUE'
      ? 'starterDeck.summary.glue'
      : 'starterDeck.summary.duplex',
    {
      cards: formatNumber(cardCount, locale),
      pieces: formatNumber(cardCount * 2, locale),
      pages: formatNumber(summary.pages, locale),
      sheets: formatNumber(summary.sheets, locale),
      paper: translate(`printSummary.paper.${paperName}`),
      perPage: formatNumber(summary.cardsPerPage, locale),
    },
  )

  return { ...summary, text }
}

export default function StarterDeckDialog({
  open,
  onClose,
  cardSize,
  presetName,
  paperName,
  exportMode,
  pieceOrientation,
  disabled,
  isLoadingManifest,
  isProcessing,
  progress,
  error,
  onCreate,
}: {
  open: boolean
  onClose: () => void
  cardSize: Size
  presetName: PresetName
  paperName: PaperName
  exportMode: ExportMode
  pieceOrientation: PieceOrientation
  disabled: boolean
  isLoadingManifest: boolean
  isProcessing: boolean
  progress?: { done: number; total: number }
  error?: string
  onCreate: (options: {
    includeJokers: boolean
    back: StarterBackChoice
  }) => Promise<boolean>
}) {
  const [includeJokers, setIncludeJokers] = useState(false)
  const cardCount = includeJokers ? 54 : 52
  const summary = summarizeStarterDeck({
    cardCount,
    presetName,
    paperName,
    exportMode,
    pieceOrientation,
  })
  const locale = new Intl.NumberFormat().resolvedOptions().locale
  const cardWidthMm = formatNumber((cardSize.width * 25.4) / 72, locale, {
    maximumFractionDigits: 1,
  })
  const cardHeightMm = formatNumber((cardSize.height * 25.4) / 72, locale, {
    maximumFractionDigits: 1,
  })

  function createDeck(options: {
    includeJokers: boolean
    back: StarterBackChoice
  }) {
    return onCreate(options).then((created) => {
      if (created) onClose()
      return created
    })
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={translate('deck.menu.starterDeck')}
      fullScreenOnPhone
      closeButtonLabel={translate('deck.starter.close')}
    >
      <StarterDeckPanel
        cardSize={cardSize}
        presetName={presetName}
        cardWidthMm={cardWidthMm}
        cardHeightMm={cardHeightMm}
        paperName={paperName}
        disabled={disabled}
        isLoadingManifest={isLoadingManifest}
        isProcessing={isProcessing}
        progress={progress}
        error={error}
        includeJokers={includeJokers}
        onIncludeJokersChange={setIncludeJokers}
        summaryText={summary.text}
        onCreate={createDeck}
      />
    </Dialog>
  )
}
