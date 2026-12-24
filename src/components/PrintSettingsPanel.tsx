import { formatNumber } from '../i18n/numbers.ts'
import type { ModeSummary, PrintMode } from '../lib/printSummary.ts'
import type { PieceOrientation } from '../lib/geometry.ts'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import ChoiceTip from './ChoiceTip.tsx'

export type { PaperName } from '../hooks/useSettings.ts'

const translate = createTranslator(en, 'en')

type PrintSettingsPanelProps = {
  printMode: PrintMode
  pieceOrientation: PieceOrientation
  summaries: Record<PrintMode, ModeSummary>
  autoSummary: ModeSummary
  disabled: boolean
  loadingProject: boolean
  onPrintModeChange: (value: PrintMode) => void
  onPieceOrientationChange: (value: string) => void
  showOrientation?: boolean
  className?: string
}

// In the order that the person reads them.
const PRINT_MODES: Array<{
  value: PrintMode
  labelKey: string
  tipKey: string
  offered: (summaries: Record<PrintMode, ModeSummary>) => boolean
}> = [
  {
    value: 'TWO_SIDES_HAND',
    labelKey: 'deck.print.twoSidesAccurate',
    tipKey: 'print.tip.accurate',
    offered: () => true,
  },
  {
    value: 'TWO_SIDES_DENSE',
    labelKey: 'deck.print.twoSidesDense',
    tipKey: 'print.tip.dense',
    // Only when it fits more cards on a page than accurate printing.
    offered: (summaries) =>
      summaries.TWO_SIDES_DENSE.cardsPerPage >
      summaries.TWO_SIDES_HAND.cardsPerPage,
  },
  {
    value: 'ONE_SIDE_GLUE',
    labelKey: 'deck.print.oneSide',
    tipKey: 'print.tip.glue',
    offered: () => true,
  },
  {
    value: 'TWO_SIDES_MACHINE',
    labelKey: 'print.choice.cricut',
    tipKey: 'print.tip.cricut',
    // Shown always. It is disabled when there is no template.
    offered: () => true,
  },
]

export default function PrintSettingsPanel({
  printMode,
  pieceOrientation,
  summaries,
  autoSummary,
  disabled,
  loadingProject,
  onPrintModeChange,
  onPieceOrientationChange,
  showOrientation = true,
  className,
}: PrintSettingsPanelProps) {
  const locale = new Intl.NumberFormat().resolvedOptions().locale
  const autoOrientation = autoSummary.rotated ? 'Landscape' : 'Portrait'
  const autoLabel = translate('deck.print.orientation.autoLabel', {
    orientation: autoOrientation,
    count: formatNumber(autoSummary.cardsPerPage, locale),
  })

  return (
    <section className={className ?? 'space-y-4'}>
      <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
        <legend className="sr-only">{translate('deck.print.cutChoice')}</legend>
        {PRINT_MODES.filter(({ offered }) => offered(summaries)).map(
          ({ value, labelKey, tipKey }) => {
            const summary = summaries[value]
            const cricut = value === 'TWO_SIDES_MACHINE'
            const unavailable = cricut && summary.cardsPerPage === 0
            const line = unavailable
              ? translate('print.choice.cricut.unavailable')
              : translate(
                  value === 'ONE_SIDE_GLUE'
                    ? 'print.choice.faces'
                    : 'print.choice.cards',
                  {
                    count: summary.sheets,
                    cards: formatNumber(summary.cardsPerPage, locale),
                  },
                )
            const label = translate(labelKey)
            return (
              <div
                key={value}
                className={`flex items-center gap-1 rounded-[10px] border pr-1.5 ${
                  printMode === value
                    ? 'border-2 border-secondary bg-neutral'
                    : 'border-base-300'
                }`}
              >
                <label
                  className={`flex min-h-[60px] min-w-0 flex-1 items-center gap-2.5 py-1.5 pl-3 ${
                    unavailable ? 'cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  <input
                    className="radio radio-secondary shrink-0"
                    type="radio"
                    name="print-mode"
                    value={value}
                    checked={printMode === value}
                    disabled={disabled || unavailable}
                    onChange={() => onPrintModeChange(value)}
                  />
                  <span className="min-w-0 text-sm">
                    <span className="block">{label}</span>
                    <span className="block text-xs text-base-content/70">
                      {line}
                    </span>
                    {cricut && (
                      <span className="block text-xs text-[#ffd978]">
                        {translate('print.choice.cricut.untested')}
                      </span>
                    )}
                  </span>
                </label>
                <ChoiceTip
                  label={translate('print.tip.button', { choice: label })}
                  tip={translate(tipKey)}
                />
              </div>
            )
          },
        )}
      </fieldset>

      {showOrientation && printMode === 'ONE_SIDE_GLUE' && (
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
