import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import CardEditor from './CardEditor.tsx'
import { Dialog } from './Dialog.tsx'
import { useConfirm } from './useConfirm.tsx'
import QuantityStepper from './QuantityStepper.tsx'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import type { Size } from '../lib/geometry.ts'
import { hasBackground } from '../lib/piece.ts'
import type { BleedMode, Card, CardSide } from '../types.ts'
import type { useCards } from '../hooks/useCards.ts'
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
    <section className="back-use-panel space-y-3 rounded-xl border border-[#2c3547] bg-[#1f2633] p-4 max-[699px]:space-y-0">
      {count > 1 && (
        <p className="text-sm">
          {translate('cardEditor.back.count', { count })}
        </p>
      )}
      <button
        className="back-use-button btn btn-primary min-h-11 w-full"
        type="button"
        disabled={disabled || !card.backSrc || !card.backCrop || count < 1}
        onClick={onUse}
      >
        {translate('cardEditor.back.useForEveryCard')}
      </button>
      <p className="back-use-hint text-sm text-[#a3adc2]">
        {translate('cardEditor.back.hint')}
      </p>
    </section>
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
  onDelete: (cardId: string) => void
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
  onDelete,
}: CardEditorDialogProps) {
  const {
    cards,
    selectedId,
    errors,
    handleQuantityStep,
    updateCard,
    handleImageSelect,
    handleImageRemove,
    handleCropChange,
    handleProcessedImage,
    handleError,
    handleDuplicateCard,
    handleUseBackForEveryCard,
  } = cardState
  const { confirm, dialog: deleteDialog } = useConfirm()
  const [tabState, setTabState] = useState<{ open: boolean; side: CardSide }>({
    open,
    side: initialSide,
  })
  const tabRefs = useRef<Record<CardSide, HTMLButtonElement | null>>({
    front: null,
    back: null,
  })
  const menuRef = useRef<HTMLDetailsElement>(null)
  const wasOpen = useRef(open)
  const cardIndex = cards.findIndex((card) => card.id === selectedId)
  const card = cards[cardIndex]

  if (tabState.open !== open) {
    setTabState({ open, side: open ? initialSide : tabState.side })
  }
  const side = tabState.side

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

  useEffect(() => {
    if (!open) return

    function closeMenuOutside(event: PointerEvent) {
      if (
        menuRef.current?.open &&
        !menuRef.current.contains(event.target as Node)
      ) {
        menuRef.current.open = false
      }
    }

    document.addEventListener('pointerdown', closeMenuOutside)
    return () => document.removeEventListener('pointerdown', closeMenuOutside)
  }, [open])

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

  async function handleDelete(cardId: string) {
    if (menuRef.current) menuRef.current.open = false
    const confirmed = await confirm({
      title: translate('cardEditor.delete.title'),
      message: translate('cardEditor.delete.message'),
      confirmLabel: translate('cardEditor.delete.confirm'),
      destructive: true,
    })
    if (!confirmed) return
    onDelete(cardId)
    onClose()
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
    <>
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      fullScreenOnPhone
      panelClassName="card-editor-dialog"
      bodyClassName="card-editor-dialog-body"
      footer={
        <div className="flex items-center gap-2">
          <span className="text-sm text-[#a3adc2]">
            {translate('cardEditor.copies')}
          </span>
          <QuantityStepper
            quantity={card.quantity}
            cardLabel={title}
            groupLabel={translate('cardEditor.copies')}
            disabled={disabled}
            decreaseLabel={translate('cardEditor.copies.fewer')}
            increaseLabel={translate('cardEditor.copies.more')}
            onStep={(direction) => handleQuantityStep(card.id, direction)}
          />
          <span className="flex-1" />
          <button
            className="btn btn-primary min-h-11 px-6"
            type="button"
            onClick={side === 'front' ? () => moveTab('back') : onClose}
          >
            {translate(side === 'front' ? 'cardEditor.footer.nextBack' : 'cardEditor.footer.done')}
          </button>
        </div>
      }
    >
      <div className="flex min-h-full flex-col gap-3">
        <div className="flex shrink-0 items-center gap-2 border-b border-[#2c3547] pb-2">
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
          <span aria-hidden="true" className="flex-1 whitespace-nowrap text-sm text-[#a3adc2]">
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
          <details
            ref={menuRef}
            className="dropdown dropdown-end"
            onKeyDownCapture={(event) => {
              if (event.key !== 'Escape') return
              event.preventDefault()
              event.stopPropagation()
              if (menuRef.current) menuRef.current.open = false
            }}
          >
            <summary
              className="btn min-h-11 w-11 list-none border border-[#2c3547] bg-transparent p-0 text-xl"
              aria-label={translate('cardEditor.menu')}
            >
              …
            </summary>
            <ul className="menu dropdown-content z-30 mt-2 w-48 rounded-box border border-[#2c3547] bg-[#1f2633] p-2 shadow">
              <li>
                <button
                  className="min-h-11"
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    if (menuRef.current) menuRef.current.open = false
                    handleDuplicateCard(card.id)
                  }}
                >
                  {translate('cardEditor.footer.duplicate')}
                </button>
              </li>
              <li>
                <button
                  className="min-h-11 text-[#ff7aa2]"
                  type="button"
                  disabled={disabled}
                  onClick={() => void handleDelete(card.id)}
                >
                  {translate('cardEditor.footer.delete')}
                </button>
              </li>
            </ul>
          </details>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div
            className="grid min-w-0 flex-1 shrink-0 grid-cols-2 gap-2"
            role="tablist"
            aria-label={translate('cardEditor.tabs.label')}
          >
          {(['front', 'back'] as const).map((tabSide) => (
            <button
              key={tabSide}
              ref={(element) => {
                tabRefs.current[tabSide] = element
              }}
              className={`flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-lg border-b-[3px] px-3 ${
                side === tabSide
                  ? 'border-[#8f7bff] font-semibold text-[#e8ecf4]'
                  : 'border-transparent bg-[#1f2633] text-[#a3adc2]'
              }`}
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
              <span className={sideIsDone(tabSide) ? 'text-[#7ee2a8]' : 'text-[#a3adc2]'}>
                {translate(sideIsDone(tabSide) ? 'cardEditor.side.done' : 'cardEditor.side.empty')}
              </span>
            </button>
          ))}
          </div>
        </div>

        <div
          className="flex min-h-0 flex-1"
          role="tabpanel"
          id="card-editor-panel"
          aria-labelledby={`card-editor-tab-${side}`}
        >
          <CardEditor
            key={card.id}
            card={card}
            side={side}
            backPanel={backPanel}
            cardSize={cardSize}
            errors={errors}
            onCardChange={updateCard}
            onBleedModeChange={onBleedModeChange}
            onImageSelect={handleImageSelect}
            onImageRemove={handleImageRemove}
            onCropChange={handleCropChange}
            onProcessedImage={handleProcessedImage}
            onError={handleError}
          />
        </div>
      </div>
    </Dialog>
      {deleteDialog}
    </>
  )
}
