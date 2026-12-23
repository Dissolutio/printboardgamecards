import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import CardEditor from './CardEditor.tsx'
import { Dialog } from './Dialog.tsx'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import type { Size } from '../lib/geometry.ts'
import { hasBackground } from '../lib/piece.ts'
import type { BleedMode, Card, CardSide } from '../types.ts'
import type { useCards } from '../hooks/useCards.ts'
import { useEditPulse } from '../hooks/useEditPulse.ts'
import type { CropTool } from './SideCrop.tsx'
import { cardTileForFocus } from './dialogFocus.ts'

const translate = createTranslator(en, 'en')

export function BackUsePanel({
  card,
  count,
  disabled,
  onUse,
}: {
  card: Card
  count: number
  disabled: boolean
  onUse: () => void
}) {
  return (
    <section className="back-use-panel flex min-w-0 flex-1 flex-col">
      {count > 1 && (
        <p className="text-xs text-[#a3adc2] max-[699px]:sr-only">
          {translate('cardEditor.back.count', { count })}
        </p>
      )}
      <button
        className="back-use-button btn btn-outline h-auto min-h-11 w-full px-2 leading-tight"
        type="button"
        disabled={disabled || !card.backSrc || !card.backCrop || count < 1}
        onClick={onUse}
      >
        {translate('cardEditor.back.useForEveryCard')}
      </button>
      <p className="back-use-hint sr-only">
        {translate('cardEditor.back.hint')}
      </p>
    </section>
  )
}

function HistoryButton({
  direction,
  disabled,
  pulse,
  onClick,
}: {
  direction: 'undo' | 'redo'
  disabled: boolean
  pulse: number
  onClick: () => void
}) {
  return (
    <span className="relative inline-flex shrink-0 rounded-lg">
      <button
        aria-label={translate(direction === 'undo' ? 'undo.button' : 'redo.button')}
        title={translate(direction === 'undo' ? 'undo.button' : 'redo.button')}
        className="btn h-11 min-h-11 w-11 border border-[#2c3547] bg-[#1f2633] p-0"
        type="button"
        disabled={disabled}
        onClick={onClick}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path
            d={
              direction === 'undo'
                ? 'M9 14 4 9l5-5M4 9h9a7 7 0 1 1 0 14h-2'
                : 'm15 14 5-5-5-5m5 5h-9a7 7 0 1 0 0 14h2'
            }
          />
        </svg>
      </button>
      {pulse > 0 && <span key={pulse} aria-hidden="true" className="edit-pulse" />}
    </span>
  )
}

type CardEditorDialogProps = {
  open: boolean
  onClose: () => void
  cardState: ReturnType<typeof useCards>
  cardSize: Size
  disabled: boolean
  initialSide: CardSide
  onSelect: (cardId: string) => void
  onBleedModeChange: (cardId: string, mode: BleedMode) => void
}

export default function CardEditorDialog({
  open,
  onClose,
  cardState,
  cardSize,
  disabled,
  initialSide,
  onSelect,
  onBleedModeChange,
}: CardEditorDialogProps) {
  const {
    cards,
    selectedId,
    errors,
    canUndo,
    canRedo,
    historyPosition,
    openHistoryScope,
    updateCard,
    handleImageSelect,
    handleImageRemove,
    handleCropChange,
    handleProcessedImage,
    handleError,
    handleUseBackForEveryCard,
  } = cardState
  const [tabState, setTabState] = useState<{ open: boolean; side: CardSide }>({
    open,
    side: initialSide,
  })
  const tabRefs = useRef<Record<CardSide, HTMLButtonElement | null>>({
    front: null,
    back: null,
  })
  const [openTool, setOpenTool] = useState<CropTool | null>()
  const [announcement, setAnnouncement] = useState('')
  const wasOpen = useRef(open)
  const cardIndex = cards.findIndex((card) => card.id === selectedId)
  const card = cards[cardIndex]

  if (tabState.open !== open) {
    setTabState({ open, side: open ? initialSide : tabState.side })
  }
  const side = tabState.side

  // Undo and redo in the editor reach only edits made since it opened.
  useEffect(() => {
    if (!open) return
    return openHistoryScope()
  }, [open, openHistoryScope])

  // Undo can change the other side. Show the side that changed.
  const showEditedSide = useCallback((sides: CardSide[]) => {
    setTabState((current) =>
      sides.includes(current.side) ? current : { ...current, side: sides[0]! },
    )
  }, [])
  const pulse = useEditPulse({
    active: open,
    cards,
    selectedId,
    position: historyPosition,
    onEdit: showEditedSide,
  })

  useEffect(() => {
    if (wasOpen.current && !open) {
      const indexToFocus = cardIndex >= 0 ? cardIndex : 0
      window.requestAnimationFrame(() => {
        const tiles = document.querySelectorAll<HTMLButtonElement>('[data-card-tile]')
        cardTileForFocus(tiles, selectedId, indexToFocus)?.focus()
      })
    }
    wasOpen.current = open
  }, [cardIndex, open, selectedId])

  if (!card || cardIndex < 0) return null

  const cardPosition = cardIndex + 1
  const title = translate('cardEditor.header.position', {
    current: cardPosition,
    total: cards.length,
  })
  const sideHasImage = (selectedSide: CardSide) =>
    Boolean(
      selectedSide === 'front'
        ? card.frontSrc || card.frontProcessedSrc
        : card.backSrc || card.backProcessedSrc,
    )
  const sideIsDone = (selectedSide: CardSide) =>
    sideHasImage(selectedSide) || hasBackground(card, selectedSide)
  const backSourceCount = card.backSrc
    ? cards.filter((item) => item.backSrc === card.backSrc).length
    : 0

  function moveTab(nextSide: CardSide) {
    setTabState((current) => ({ ...current, side: nextSide }))
    tabRefs.current[nextSide]?.focus()
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      moveTab(
        event.key === 'ArrowRight'
          ? side === 'front'
            ? 'back'
            : 'front'
          : side === 'back'
            ? 'front'
            : 'back',
      )
    }
  }

  function restore(direction: 'undo' | 'redo') {
    cardState[direction]()
    setAnnouncement(
      translate(direction === 'undo' ? 'cardEditor.undone' : 'cardEditor.redone'),
    )
  }

  const backPanel =
    side === 'back' &&
    cards.length > 1 &&
    Boolean(card.backSrc && card.backCrop) ? (
      <BackUsePanel
        card={card}
        count={backSourceCount}
        disabled={disabled}
        onUse={() => void handleUseBackForEveryCard()}
      />
    ) : undefined

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      fullScreenOnPhone
      panelClassName="card-editor-dialog"
      bodyClassName="card-editor-dialog-body"
      footer={
        <div className="flex items-center justify-end gap-2">
          {backPanel}
          <button
            className="btn btn-primary min-h-11 shrink-0 px-6"
            type="button"
            onClick={side === 'front' ? () => moveTab('back') : onClose}
          >
            {translate(side === 'front' ? 'cardEditor.footer.nextBack' : 'cardEditor.footer.done')}
          </button>
        </div>
      }
    >
      <div className="flex min-h-full flex-col">
        <p className="sr-only" role="status">
          {announcement}
        </p>
        <div className="flex shrink-0 items-center gap-1 pt-1">
          <button
            className="btn min-h-11 w-11 border border-[#2c3547] bg-transparent p-0 text-2xl"
            type="button"
            aria-label={translate('cardEditor.close')}
            onClick={onClose}
          >
            ×
          </button>
          <button
            className="btn min-h-11 w-11 border border-[#2c3547] bg-[#1f2633] p-0"
            type="button"
            aria-label={translate('cardEditor.navigation.previous')}
            disabled={disabled || cardIndex === 0}
            onClick={() => onSelect(cards[cardIndex - 1]!.id)}
          >
            ‹
          </button>
          <span aria-hidden="true" className="min-w-0 flex-1 text-center text-sm leading-tight text-[#a3adc2]">
            {title}
          </span>
          <button
            className="btn min-h-11 w-11 border border-[#2c3547] bg-[#1f2633] p-0"
            type="button"
            aria-label={translate('cardEditor.navigation.next')}
            disabled={disabled || cardIndex === cards.length - 1}
            onClick={() => onSelect(cards[cardIndex + 1]!.id)}
          >
            ›
          </button>
          <span aria-hidden="true" className="w-1" />
          <HistoryButton
            direction="undo"
            disabled={disabled || !canUndo}
            pulse={pulse}
            onClick={() => restore('undo')}
          />
          <HistoryButton
            direction="redo"
            disabled={disabled || !canRedo}
            pulse={0}
            onClick={() => restore('redo')}
          />
        </div>

        <div
          className="card-tabs shrink-0"
          role="tablist"
          aria-label={translate('cardEditor.tabs.label')}
        >
          {(['front', 'back'] as const).map((tabSide) => (
            <button
              key={tabSide}
              ref={(element) => {
                tabRefs.current[tabSide] = element
              }}
              className="card-tab"
              type="button"
              role="tab"
              id={`card-editor-tab-${tabSide}`}
              aria-selected={side === tabSide}
              aria-controls="card-editor-panel"
              tabIndex={side === tabSide ? 0 : -1}
              onClick={() =>
                setTabState((current) => ({ ...current, side: tabSide }))
              }
              onKeyDown={handleTabKeyDown}
            >
              {translate(tabSide === 'front' ? 'cardEditor.tabs.front.step' : 'cardEditor.tabs.back.step')}
              {sideIsDone(tabSide) ? (
                <svg
                  role="img"
                  aria-label={translate('cardEditor.side.done')}
                  viewBox="0 0 16 16"
                  className="h-4 w-4 text-[#7ee2a8]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <path d="m3 8.5 3.5 3.5L13 4.5" />
                </svg>
              ) : (
                <span
                  role="img"
                  aria-label={translate('cardEditor.side.empty')}
                  className="h-2 w-2 rounded-full border border-current"
                />
              )}
            </button>
          ))}
        </div>

        <div
          className="flex min-h-0 flex-1 pt-2"
          role="tabpanel"
          id="card-editor-panel"
          aria-labelledby={`card-editor-tab-${side}`}
        >
          <CardEditor
            key={card.id}
            card={card}
            side={side}
            openTool={openTool}
            onOpenToolChange={setOpenTool}
            pulse={pulse}
            cardSize={cardSize}
            errors={errors}
            onCardChange={updateCard}
            onBleedModeChange={onBleedModeChange}
            onImageSelect={handleImageSelect}
            onImageRemove={(removedSide) => {
              handleImageRemove(removedSide)
              setAnnouncement(translate('undo.toast.imageRemoved'))
            }}
            onCropChange={handleCropChange}
            onProcessedImage={handleProcessedImage}
            onError={handleError}
          />
        </div>
      </div>
    </Dialog>
  )
}
