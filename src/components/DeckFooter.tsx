import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import type { ModeSummary } from '../lib/printSummary.ts'

const translate = createTranslator(en, 'en')

export default function DeckFooter({
  summary,
  missingFrontCount,
  disabled,
  onPrint,
}: {
  summary: ModeSummary
  missingFrontCount: number
  disabled: boolean
  onPrint: () => void
}) {
  return (
    <footer className="flex min-h-[80px] shrink-0 items-center gap-3 border-t border-[#2c3547] bg-[#141922] px-4 py-3 min-[700px]:hidden">
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold">
          {summary.sheets === 0
            ? translate('deck.footer.noSheets')
            : translate('deck.footer.sheetCount', { count: summary.sheets })}
        </span>
        <span
          className={`text-[13px] ${
            missingFrontCount > 0 ? 'text-[#ffd978]' : 'text-[#7ee2a8]'
          }`}
        >
          {missingFrontCount > 0
            ? translate('deck.footer.missingFront', { count: missingFrontCount })
            : translate('deck.footer.ready')}
        </span>
      </div>
      <button
        aria-label={translate('deck.print.open')}
        className="btn btn-primary min-h-[52px] min-w-[120px] rounded-[10px] px-5 text-base"
        type="button"
        disabled={summary.sheets === 0 || disabled}
        onClick={onPrint}
      >
        {translate('deck.print.open')}
      </button>
    </footer>
  )
}
