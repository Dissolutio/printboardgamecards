import type { ChangeEvent } from 'react'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import type { CardSide } from '../types.ts'
import DeckMenu from './DeckMenu.tsx'

const translate = createTranslator(en, 'en')

type DeckHeaderProps = {
  saved?: boolean
  printDisabled?: boolean
  projectName: string
  cardCount: number
  sheets: number
  /** Every card that could print is set to 0 copies. */
  allZero?: boolean
  /** The side that every card shows, or mixed. */
  side: CardSide | 'mixed'
  disabled: boolean
  historyDisabled: boolean
  canUndo: boolean
  canRedo: boolean
  onProjectNameChange: (value: string) => void
  onSideChange: (side: CardSide) => void
  onUndo: () => void
  onRedo: () => void
  onOpenSettings: () => void
  onOpenPrint: () => void
  onNewDeck: () => void
  onStarterDeck: () => void
  onOpenProject: () => void
  onSaveProject: () => void
  onAlignPrinter: () => void
  onAdjustPdf: () => void
  onHelp: () => void
  selecting?: boolean
  selectDisabled?: boolean
  onStartSelecting?: () => void
}

function SideSwitch({
  side,
  onChange,
}: {
  side: CardSide | 'mixed'
  onChange: (side: CardSide) => void
}) {
  return (
    <div className="flex w-full shrink-0 rounded-[10px] border border-[#2c3547] bg-[#181e29] p-[3px] min-[700px]:w-auto">
      {(['front', 'back'] as const).map((value) => (
        <button
          key={value}
          aria-pressed={side === value}
          className={`min-h-11 min-w-20 flex-1 rounded-lg px-4 font-semibold min-[700px]:flex-none ${
            side === value ? 'bg-[#30374f] text-[#e8ecf4]' : 'bg-transparent text-[#a3adc2]'
          }`}
          type="button"
          onClick={() => onChange(value)}
        >
          {translate(`deck.side.${value === 'front' ? 'fronts' : 'backs'}`)}
        </button>
      ))}
    </div>
  )
}

export default function DeckHeader({
  saved = false,
  printDisabled = false,
  projectName,
  cardCount,
  sheets,
  allZero = false,
  side,
  disabled,
  historyDisabled,
  canUndo,
  canRedo,
  onProjectNameChange,
  onSideChange,
  onUndo,
  onRedo,
  onOpenSettings,
  onOpenPrint,
  onNewDeck,
  onStarterDeck,
  onOpenProject,
  onSaveProject,
  onAlignPrinter,
  onAdjustPdf,
  onHelp,
  selecting = false,
  selectDisabled = false,
  onStartSelecting,
}: DeckHeaderProps) {
  function handleNameChange(event: ChangeEvent<HTMLInputElement>) {
    onProjectNameChange(event.currentTarget.value)
  }

  return (
    <header className="relative z-20 flex h-[60px] shrink-0 items-center gap-1 border-b border-[#2c3547] bg-[#10141c] px-2">
      <DeckMenu
        disabled={disabled}
        canRedo={canRedo}
        historyDisabled={historyDisabled}
        onNewDeck={onNewDeck}
        onStarterDeck={onStarterDeck}
        onOpenProject={onOpenProject}
        onSaveProject={onSaveProject}
        onRedo={onRedo}
        onAlignPrinter={onAlignPrinter}
        onAdjustPdf={onAdjustPdf}
        onHelp={onHelp}
      />
      <div className="flex min-w-0 flex-1 flex-col pl-1 min-[1000px]:w-[320px] min-[1000px]:flex-none">
        <label className="sr-only" htmlFor="deck-name">
          {translate('deck.header.projectName')}
        </label>
        <input
          id="deck-name"
          aria-label={translate('deck.header.projectName')}
          className="h-6 min-w-0 w-full border-0 bg-transparent p-0 text-base font-semibold leading-5 text-[#e8ecf4] outline-none focus-visible:ring-1 focus-visible:ring-[#8f7bff]"
          type="text"
          value={projectName}
          onChange={handleNameChange}
        />
        <span className="flex min-w-0 gap-2 text-[13px] leading-4 text-[#a3adc2]">
          <span className="shrink-0">{translate('deck.header.count', { count: cardCount })}</span>
          {saved && <span className="truncate text-[#7ee2a8]">{translate('autosave.saved')}</span>}
        </span>
      </div>
      <div className="hidden min-[700px]:block min-[1000px]:absolute min-[1000px]:left-1/2 min-[1000px]:top-1/2 min-[1000px]:-translate-x-1/2 min-[1000px]:-translate-y-1/2">
        <SideSwitch side={side} onChange={onSideChange} />
      </div>
      <div className="hidden min-[1000px]:block min-[1000px]:flex-1" />
      <button
        data-select-button
        aria-label={translate('deck.select.startName')}
        className={`btn btn-ghost hidden h-11 min-h-11 shrink-0 px-3 min-[700px]:ml-auto min-[700px]:inline-flex min-[1000px]:ml-0 ${
          selecting ? 'invisible' : ''
        }`}
        type="button"
        disabled={selectDisabled}
        onClick={onStartSelecting}
      >
        {translate('deck.select.start')}
      </button>
      <button
        aria-label={translate('undo.button')}
        className="btn btn-ghost h-11 min-h-11 w-11 shrink-0 p-0"
        type="button"
        disabled={historyDisabled || !canUndo}
        onClick={onUndo}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 14 4 9l5-5M4 9h9a7 7 0 1 1 0 14h-2" />
        </svg>
      </button>
      <button
        aria-label={translate('redo.button')}
        className="btn btn-ghost hidden h-11 min-h-11 w-11 shrink-0 p-0 min-[700px]:inline-flex"
        type="button"
        disabled={historyDisabled || !canRedo}
        onClick={onRedo}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m15 14 5-5-5-5m5 5h-9a7 7 0 1 0 0 14h2" />
        </svg>
      </button>
      <button
        aria-label={translate('deck.header.settings')}
        className="btn btn-ghost h-11 min-h-11 w-11 shrink-0 p-0"
        type="button"
        onClick={onOpenSettings}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <circle cx="12" cy="12" r="3" />
          <circle cx="12" cy="12" r="8" />
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" />
        </svg>
      </button>
      <button
        aria-label={translate('deck.print.open')}
        className="btn btn-primary hidden min-h-11 shrink-0 px-4 min-[700px]:inline-flex"
        type="button"
        disabled={(sheets === 0 && !allZero) || disabled || printDisabled}
        onClick={onOpenPrint}
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M5 7V2h10v5M5 14H2.5V7h15v7H15M5 11.5h10V18H5z" />
        </svg>
        {sheets === 0
          ? translate('deck.print.open')
          : translate('deck.print.button', { count: sheets })}
      </button>
    </header>
  )
}

export { SideSwitch }
