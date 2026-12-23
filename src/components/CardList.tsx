import { useEffect, useId, useRef, useState } from 'react'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import { formatNumber } from '../i18n/numbers.ts'
import { calculateDeckGrid, showAddCardLabel } from '../lib/deckGrid.ts'
import { hasBackground } from '../lib/piece.ts'
import { createLongPress } from '../lib/longPress.ts'
import { isBlankDeck } from '../lib/selection.ts'
import type { Size } from '../lib/geometry.ts'
import type { Card, CardSide } from '../types.ts'
import CardFace from './CardFace.tsx'

const translate = createTranslator(en, 'en')
const GRID_GAP = 6

/** A restored picture that is not made yet. */
function isWaiting(card: Card, side: CardSide): boolean {
  return side === 'front'
    ? Boolean(card.frontSrc && card.frontCrop && !card.frontProcessedSrc)
    : Boolean(card.backSrc && card.backCrop && !card.backProcessedSrc)
}

type CardListProps = {
  cards: Card[]
  cardSize: Size
  side: CardSide
  disabled: boolean
  onAdd: () => void
  onSelect: (cardId: string, side: CardSide) => void
  onStartStarterDeck: () => void
  /** The chosen card ids in selection mode. Undefined outside selection mode. */
  selection?: ReadonlySet<string>
  highlightIds?: ReadonlySet<string>
  /** Saved pictures are still being made again. */
  restoring?: boolean
  onToggle?: (cardId: string) => void
  onLongPress?: (cardId: string) => void
}

export default function CardList({
  cards,
  cardSize,
  side,
  disabled,
  onAdd,
  onSelect,
  onStartStarterDeck,
  selection,
  highlightIds,
  restoring = false,
  onToggle,
  onLongPress,
}: CardListProps) {
  const [longPress] = useState(() => createLongPress())
  const idPrefix = useId()
  const selecting = selection !== undefined
  const gridAreaRef = useRef<HTMLDivElement>(null)
  const [area, setArea] = useState({ width: 358, height: 600 })
  const blankDeck = isBlankDeck(cards)
  const compactDeck = cards.length > 1 && cards.length <= 9
  const gap = blankDeck || compactDeck ? 12 : GRID_GAP
  const grid = calculateDeckGrid({
    tileCount: cards.length + 1,
    width: area.width,
    height: blankDeck ? Math.max(0, area.height - 116) : area.height,
    aspectRatio: cardSize.width / cardSize.height,
    gap,
    maxTileWidth: 260,
  })
  const locale = new Intl.NumberFormat().resolvedOptions().locale
  const tileWidth = `${grid.tileWidth}px`
  const tileHeight = `${grid.tileHeight}px`
  const checkSize = `${Math.round(Math.min(26, Math.max(16, grid.tileWidth * 0.3)))}px`

  useEffect(() => () => longPress.cancel(), [longPress])

  useEffect(() => {
    if (disabled) longPress.cancel()
  }, [disabled, longPress])

  useEffect(() => {
    const element = gridAreaRef.current
    if (!element) return

    const measure = () => {
      const style = window.getComputedStyle(element)
      const { width, height } = element.getBoundingClientRect()
      const measuredWidth =
        width - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight)
      const measuredHeight =
        height - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom)
      if (measuredWidth > 0 && measuredHeight > 0) {
        setArea({ width: measuredWidth, height: measuredHeight })
      }
    }

    measure()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure)
      return () => window.removeEventListener('resize', measure)
    }

    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <section
      ref={gridAreaRef}
      className={`flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-3 min-[700px]:max-h-[720px] ${
        compactDeck ? 'max-[699px]:max-h-[45vh]' : ''
      }`}
      aria-label={translate('deck.grid.label')}
      onScroll={longPress.cancel}
      onDragStart={(event) => event.preventDefault()}
    >
      <div className={`flex flex-col ${blankDeck ? 'my-auto' : ''}`}>
        <div
          className="grid w-fit self-center"
          style={{
            gridTemplateColumns: `repeat(${grid.columns}, ${tileWidth})`,
            gap: `${gap}px`,
          }}
        >
          {cards.map((card, index) => {
            const hasImage =
              side === 'front'
                ? Boolean(card.frontSrc || card.frontProcessedSrc)
                : Boolean(card.backSrc || card.backProcessedSrc)
            const isEmpty = !hasImage && !hasBackground(card, side)
            const labelKey = isEmpty
              ? `deck.tile.${side}.empty`
              : hasBackground(card, side)
                ? `deck.tile.${side}.color`
                : `deck.tile.${side}.picture`
            const label = translate(labelKey, { number: index + 1 })

            const checked = selection?.has(card.id) ?? false

            return (
              <button
                key={card.id}
                data-card-tile
                data-card-id={card.id}
                aria-label={label}
                aria-describedby={
                  card.quantity === 0 ? `${idPrefix}-${card.id}` : undefined
                }
                role={selecting ? 'checkbox' : undefined}
                aria-checked={selecting ? checked : undefined}
                className={`relative min-w-0 select-none overflow-hidden rounded-[5px] bg-[#1b2130] p-0 text-left [-webkit-touch-callout:none] [&_img]:pointer-events-none ${
                  isEmpty || checked ? 'border-0' : 'border border-[#2c3547]'
                }`}
                type="button"
                disabled={disabled}
                style={{ width: tileWidth, height: tileHeight }}
                onPointerDown={(event) => {
                  if (!event.isPrimary) {
                    longPress.cancel()
                  } else if (event.button === 0 && !disabled) {
                    longPress.down(
                      event.clientX,
                      event.clientY,
                      selecting || !onLongPress ? undefined : () => onLongPress(card.id),
                    )
                  }
                }}
                onPointerMove={(event) => longPress.move(event.clientX, event.clientY)}
                onPointerUp={longPress.cancel}
                onPointerCancel={longPress.cancel}
                onPointerLeave={longPress.cancel}
                onContextMenu={(event) => event.preventDefault()}
                onClick={(event) => {
                  // The release after a long press must not act as a tap.
                  if (longPress.takeClick(event.detail)) return
                  if (selecting) onToggle?.(card.id)
                  else onSelect(card.id, side)
                }}
              >
                <span
                  className={`block h-full w-full overflow-hidden rounded-[inherit] transition-transform motion-reduce:transition-none ${
                    checked ? 'scale-[0.92] brightness-75' : ''
                  } ${card.quantity === 0 ? 'opacity-50' : ''}`}
                >
                  {restoring && isWaiting(card, side) ? (
                    <span
                      data-picture-waiting
                      className="block h-full w-full bg-[#2c3547] motion-safe:animate-pulse"
                    />
                  ) : (
                    <CardFace
                      card={card}
                      side={side}
                      cardSize={cardSize}
                      showBleedRing={card.bleedMode === 'COLOR'}
                      className="h-full w-full"
                      alt={label}
                    />
                  )}
                </span>
                {checked && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-[5px] border-[3px] border-[#8f7bff]"
                  />
                )}
                {highlightIds?.has(card.id) && (
                  <span
                    aria-hidden="true"
                    data-new-card
                    className="pointer-events-none absolute inset-0 rounded-[5px] border-4 border-[#8f7bff] motion-safe:animate-pulse"
                  />
                )}
                {selecting && (
                  <span
                    aria-hidden="true"
                    data-check-circle
                    className={`pointer-events-none absolute left-[3px] top-[3px] flex items-center justify-center rounded-full border-2 border-white shadow-[0_0_0_1.5px_#10141c] ${
                      checked ? 'bg-[#6a48f5]' : 'bg-[#10141c]/50'
                    }`}
                    style={{ width: checkSize, height: checkSize }}
                  >
                    {checked && (
                      <svg viewBox="0 0 16 16" className="h-[75%] w-[75%]" fill="none" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m3 8.5 3.2 3L13 4.5" />
                      </svg>
                    )}
                  </span>
                )}
                {card.quantity === 0 && (
                  <span
                    id={`${idPrefix}-${card.id}`}
                    data-not-printing-badge
                    className="absolute right-1 top-1 rounded-full border border-[#a3adc2] bg-[#10141c] px-1.5 text-xs font-semibold text-[#e8ecf4]"
                  >
                    <span aria-hidden="true">{formatNumber(0, locale)}</span>
                    <span className="sr-only">{translate('deck.tile.notPrinting')}</span>
                  </span>
                )}
                {card.quantity > 1 && (
                  <span
                    aria-label={translate('card.copyCount.output', {
                      count: card.quantity,
                    })}
                    className="absolute right-1 top-1 rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-content"
                  >
                    {formatNumber(card.quantity, locale)}
                  </span>
                )}
              </button>
            )
          })}
          <button
            aria-label={translate('deck.addCard')}
            className="flex min-w-0 flex-col items-center justify-center gap-1 rounded-[5px] border-2 border-dashed border-[#55617a] bg-transparent p-1 text-center text-sm text-[#a3adc2] disabled:opacity-40"
            type="button"
            disabled={disabled || selecting}
            style={{ width: tileWidth, height: tileHeight }}
            onClick={onAdd}
          >
            <span aria-hidden="true" className="text-2xl leading-none">+</span>
            {showAddCardLabel(grid.tileWidth) && (
              <span>{translate('deck.addCard')}</span>
            )}
          </button>
        </div>
        {blankDeck && (
          <div className="mx-auto mt-5 flex flex-col items-center gap-3 text-center">
            <span className="text-base font-semibold">
              {translate('deck.empty.prompt')}
            </span>
            <button
              className="btn btn-outline min-h-11 border-[#55617a] px-4 text-[#b9acff]"
              type="button"
              disabled={disabled}
              onClick={onStartStarterDeck}
            >
              {translate('deck.empty.starter')}
            </button>
          </div>
        )}
      </div>
      {selecting && (
        // On short wide screens the action bar covers the end of the list.
        <div
          aria-hidden="true"
          className="hidden h-20 shrink-0 min-[700px]:[@media(max-height:859px)]:block"
        />
      )}
    </section>
  )
}
