import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import type { ModeSummary } from '../lib/printSummary.ts'

const translate = createTranslator(en, 'en')

export default function DeckFooter({
  summary,
  missingFrontCount,
  disabled,
  allZero = false,
  onPrint,
}: {
  summary: ModeSummary
  missingFrontCount: number
  disabled: boolean
  /** Every card that could print is set to 0 copies. */
  allZero?: boolean
  onPrint: () => void
}) {
  return (
    <footer     className="mt-auto flex min-h-[80px] shrink-0 items-center gap-3 border-t border-[#2c3547] bg-[#141922] px-4 py-3 min-[700px]:hidden">
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold">
          {allZero
            ? translate('deck.footer.allZero')
            : summary.sheets === 0
              ? translate('deck.footer.noSheets')
              : translate('deck.footer.sheetCount', { count: summary.sheets })}
        </span>
        {missingFrontCount > 0 ? (
          <span className="text-[13px] text-[#ffd978]">
            {translate('deck.footer.missingFront', { count: missingFrontCount })}
          </span>
        ) : allZero ? (
          <span className="text-[13px] text-[#a3adc2]">
            {translate('deck.footer.addCopies')}
          </span>
        ) : (
          summary.sheets > 0 && (
            <span className="text-[13px] text-[#7ee2a8]">
              {translate('deck.footer.ready')}
            </span>
          )
        )}
      </div>
      <button
        aria-label={translate('deck.print.open')}
        className="btn btn-primary min-h-[52px] min-w-[120px] rounded-[10px] px-5 text-base disabled:!bg-[#202838] disabled:!text-[#a3adc2]"
        type="button"
        disabled={(summary.sheets === 0 && !allZero) || disabled}
        onClick={onPrint}
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M5 7V2h10v5M5 14H2.5V7h15v7H15M5 11.5h10V18H5z" />
        </svg>
        {translate('deck.print.open')}
      </button>
    </footer>
  )
}
