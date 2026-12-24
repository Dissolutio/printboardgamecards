import { useEffect, useRef, useState } from 'react'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import { useCardFlips } from '../hooks/useCardFlips.ts'
import { useCardSelection } from '../hooks/useCardSelection.ts'
import { isBlankDeck } from '../lib/selection.ts'
import { notPrintingCards } from '../lib/deck.ts'
import SelectionBar from './SelectionBar.tsx'
import type { CardSide } from '../types.ts'
import type { ModeSummary } from '../lib/printSummary.ts'
import type { Size } from '../lib/geometry.ts'
import type { Card } from '../types.ts'
import { SideSwitch } from './DeckHeader.tsx'
import DeckFooter from './DeckFooter.tsx'
import DeckHeader from './DeckHeader.tsx'
import CardList from './CardList.tsx'

const translate = createTranslator(en, 'en')
const HIGHLIGHT_MS = 2000

type FocusTarget = { cardId: string } | 'selectButton'

type DeckScreenProps = {
  /** The deck on screen is in storage on this device. */
  saved?: boolean
  saveFailed?: boolean
  otherTab?: boolean
  /** Saved pictures are still being made again. */
  restoring?: boolean
  deckVersion: number
  onDuplicateCards: (cardIds: ReadonlySet<string>) => string[]
  onDeleteCards: (cardIds: ReadonlySet<string>) => void
  cards: Card[]
  cardSize: Size
  projectName: string
  cardCount: number
  summary: ModeSummary
  missingFrontCount: number
  disabled: boolean
  historyDisabled: boolean
  canUndo: boolean
  canRedo: boolean
  onProjectNameChange: (value: string) => void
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
  onAddCard: () => void
  onOpenCard: (cardId: string, side: CardSide) => void
}

export default function DeckScreen({
  saved = false,
  saveFailed = false,
  otherTab = false,
  restoring = false,
  deckVersion,
  onDuplicateCards,
  onDeleteCards,
  cards,
  cardSize,
  projectName,
  cardCount,
  summary,
  missingFrontCount,
  disabled,
  historyDisabled,
  canUndo,
  canRedo,
  onProjectNameChange,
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
  onAddCard,
  onOpenCard,
}: DeckScreenProps) {
  const cardFlips = useCardFlips(cards, deckVersion)
  const selection = useCardSelection(cards, deckVersion)
  const [highlightIds, setHighlightIds] = useState<ReadonlySet<string>>()
  const pendingFocus = useRef<FocusTarget>(undefined)
  const longPressedId = useRef<string>(undefined)
  const selectDisabled = disabled || isBlankDeck(cards)
  // The print dialog must still open, because copies are changed there.
  const allZero = summary.sheets === 0 && notPrintingCards(cards).length > 0

  useEffect(() => {
    const target = pendingFocus.current
    if (!target) return
    pendingFocus.current = undefined
    if (target === 'selectButton') {
      // One button is for phones and one is for wide screens. Focus the visible one.
      const button = Array.from(
        document.querySelectorAll<HTMLButtonElement>('[data-select-button]'),
      ).find((element) => element.getClientRects().length > 0)
      if (button && !button.disabled) {
        button.focus()
        return
      }
    }
    const tiles = Array.from(document.querySelectorAll<HTMLElement>('[data-card-tile]'))
    const tile =
      target === 'selectButton'
        ? tiles[0]
        : tiles.find((element) => element.dataset.cardId === target.cardId)
    tile?.focus()
  })

  useEffect(() => {
    if (!highlightIds) return
    const first = document.querySelector('[data-new-card]')
    first?.closest('[data-card-tile]')?.scrollIntoView?.({ block: 'nearest' })
    const timer = window.setTimeout(() => setHighlightIds(undefined), HIGHLIGHT_MS)
    return () => window.clearTimeout(timer)
  }, [highlightIds])

  function startSelecting(cardId?: string) {
    longPressedId.current = cardId
    const focusId = cardId ?? cards[0]?.id
    if (focusId) pendingFocus.current = { cardId: focusId }
    setHighlightIds(undefined)
    selection.start(cardId)
    if (cardId) navigator.vibrate?.(10)
  }

  function stopSelecting() {
    const cardId = longPressedId.current
    pendingFocus.current =
      cardId && cards.some((card) => card.id === cardId) ? { cardId } : 'selectButton'
    selection.stop()
  }

  const stopSelectingRef = useRef(stopSelecting)
  useEffect(() => {
    stopSelectingRef.current = stopSelecting
  })

  useEffect(() => {
    if (!selection.active) return
    function handleEscape(event: KeyboardEvent) {
      // An open dialog or menu is on top, so Escape belongs to it.
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (document.querySelector('[role="dialog"], [role="alertdialog"], dialog[open]')) return
      event.preventDefault()
      stopSelectingRef.current()
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [selection.active])

  function duplicateSelected() {
    const newIds = onDuplicateCards(selection.ids)
    if (newIds.length === 0) return
    pendingFocus.current = { cardId: newIds[0]! }
    setHighlightIds(new Set(newIds))
    selection.stop()
  }

  function deleteSelected() {
    pendingFocus.current = 'selectButton'
    onDeleteCards(selection.ids)
    selection.stop()
  }

  return (
    <main className="flex h-[100dvh] min-h-0 flex-col overflow-hidden bg-[#10141c] text-[#e8ecf4]">
      <DeckHeader
        saved={saved}
        projectName={projectName}
        cardCount={cardCount}
        sheets={summary.sheets}
        allZero={allZero}
        side={cardFlips.side}
        disabled={disabled}
        printDisabled={restoring}
        historyDisabled={historyDisabled}
        canUndo={canUndo}
        canRedo={canRedo}
        onProjectNameChange={onProjectNameChange}
        onSideChange={cardFlips.setAll}
        onUndo={onUndo}
        onRedo={onRedo}
        onOpenSettings={onOpenSettings}
        onOpenPrint={onOpenPrint}
        onNewDeck={onNewDeck}
        onStarterDeck={onStarterDeck}
        onOpenProject={onOpenProject}
        onSaveProject={onSaveProject}
        onAlignPrinter={onAlignPrinter}
        onAdjustPdf={onAdjustPdf}
        onHelp={onHelp}
        selecting={selection.active}
        selectDisabled={selectDisabled}
        onStartSelecting={() => startSelecting()}
      />
      {(otherTab || saveFailed) && (
        <p
          role="status"
          className="shrink-0 border-b border-[#2c3547] bg-[#1f2633] px-4 py-1.5 text-center text-[13px] leading-snug text-[#ffd978]"
        >
          {translate(otherTab ? 'autosave.otherTab' : 'autosave.failed')}
        </p>
      )}
      <div className="flex shrink-0 items-stretch justify-center gap-2 px-4 pt-2 min-[700px]:hidden">
        <div className="min-w-0 flex-1">
          <SideSwitch side={cardFlips.side} onChange={cardFlips.setAll} />
        </div>
        <button
          data-select-button
          aria-label={translate('deck.select.startName')}
          className={`btn btn-outline h-auto min-h-11 shrink-0 rounded-[10px] border-[#2c3547] px-3 ${
            selection.active ? 'invisible' : ''
          }`}
          type="button"
          disabled={selectDisabled}
          onClick={() => startSelecting()}
        >
          {translate('deck.select.start')}
        </button>
      </div>
      <CardList
        cards={cards}
        cardSize={cardSize}
        side={cardFlips.flips.side}
        flips={cardFlips.flips}
        onFlip={cardFlips.flip}
        disabled={disabled}
        onAdd={onAddCard}
        onSelect={onOpenCard}
        onStartStarterDeck={onStarterDeck}
        selection={selection.active ? selection.ids : undefined}
        highlightIds={highlightIds}
        restoring={restoring}
        onToggle={selection.toggle}
        onLongPress={startSelecting}
      />
      <div className="relative mt-auto shrink-0">
        {/* The footer keeps its space, so that the cards do not move. */}
        <div className={selection.active ? 'invisible' : ''}>
          <DeckFooter
            summary={summary}
            missingFrontCount={restoring ? 0 : missingFrontCount}
            disabled={disabled || restoring}
              allZero={allZero}
            onPrint={onOpenPrint}
          />
        </div>
        {selection.active && (
          <SelectionBar
            selectedCount={selection.ids.size}
            allSelected={selection.ids.size === cards.length}
            disabled={disabled}
            onSelectAll={selection.selectAll}
            onClear={selection.clear}
            onDuplicate={duplicateSelected}
            onDelete={deleteSelected}
            onDone={stopSelecting}
          />
        )}
      </div>
    </main>
  )
}
