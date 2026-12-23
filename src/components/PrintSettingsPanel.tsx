import { formatNumber } from '../i18n/numbers.ts'
import { printSummaryLabels } from '../lib/printSummaryLabels.ts'
import type { ModeSummary, PrintMode } from '../lib/printSummary.ts'
import type { PieceOrientation } from '../lib/geometry.ts'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'

export type { PaperName } from '../hooks/useSettings.ts'

const translate = createTranslator(en, 'en')

type PrintSettingsPanelProps = {
  printMode: PrintMode
  pieceOrientation: PieceOrientation
  summaries: Record<PrintMode, ModeSummary>
  autoSummary: ModeSummary
  cardCount: number
  disabled: boolean
  loadingProject: boolean
  onPrintModeChange: (value: PrintMode) => void
  onPieceOrientationChange: (value: string) => void
}

const PRINT_MODES: Array<{
  value: PrintMode
  labelKey: string
}> = [
  { value: 'ONE_SIDE_GLUE', labelKey: 'deck.print.oneSide' },
  { value: 'TWO_SIDES_HAND', labelKey: 'deck.print.twoSidesHand' },
  { value: 'TWO_SIDES_MACHINE', labelKey: 'deck.print.twoSidesMachine' },
]

export default function PrintSettingsPanel({
  printMode,
  pieceOrientation,
  summaries,
  autoSummary,
  cardCount,
  disabled,
  loadingProject,
  onPrintModeChange,
  onPieceOrientationChange,
}: PrintSettingsPanelProps) {
  const locale = new Intl.NumberFormat().resolvedOptions().locale
  const autoOrientation = autoSummary.rotated ? 'Landscape' : 'Portrait'
  const autoCardsPerPage = formatNumber(autoSummary.cardsPerPage, locale)
  const autoLabel = translate('deck.print.orientation.autoLabel', {
    orientation: autoOrientation,
    count: autoCardsPerPage,
  })

  return (
    <section className="space-y-4 rounded-[14px] border border-base-300 bg-base-100 p-5">
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-1 text-sm text-base-content/70">
          {translate('deck.print.cutChoice')}
        </legend>
        {PRINT_MODES.map(({ value, labelKey }) => {
          const unavailable = value === 'TWO_SIDES_MACHINE'
          const modeLine = unavailable
            ? translate('deck.print.comingLater')
            : printSummaryLabels(summaries[value], cardCount, locale).modeLine
          return (
            <label
              key={value}
              className={`flex min-h-11 items-start gap-2.5 rounded-[10px] border p-2.5 ${
                unavailable ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
              } ${
                printMode === value
                  ? 'border-2 border-secondary bg-neutral'
                  : 'border-base-300'
              }`}
            >
              <input
                className="radio radio-secondary mt-0.5 shrink-0"
                type="radio"
                name="print-mode"
                value={value}
                checked={printMode === value}
                disabled={disabled || unavailable}
                onChange={() => onPrintModeChange(value)}
              />
              <span className="min-w-0 text-sm">
                <span className="block">{translate(labelKey)}</span>
                <span className="block text-xs text-base-content/70">
                  {modeLine}
                </span>
              </span>
            </label>
          )
        })}
      </fieldset>

      {printMode === 'ONE_SIDE_GLUE' && (
        <>
          <label className="form-control">
            <span className="label-text mb-1">{translate('deck.print.orientation')}</span>
            <select
              className="select select-bordered min-h-11 w-full"
              value={pieceOrientation}
              disabled={disabled || loadingProject}
              onChange={(event) => onPieceOrientationChange(event.currentTarget.value)}
            >
              <option value="AUTO">{autoLabel}</option>
              <option value="UPRIGHT">Portrait</option>
              <option value="ROTATED">Landscape</option>
            </select>
          </label>
          <p className="m-0 text-sm text-base-content/70">
            {translate('deck.print.orientationHint')}
          </p>
        </>
      )}
    </section>
  )
}
