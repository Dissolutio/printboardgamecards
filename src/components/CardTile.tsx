import { useId, useRef, type PointerEvent } from 'react'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import { formatNumber } from '../i18n/numbers.ts'
import { swipeDirection, type TurnDirection } from '../lib/cardFlip.ts'
import { showFlipButton } from '../lib/deckGrid.ts'
import { hasBackground } from '../lib/piece.ts'
import type { createLongPress } from '../lib/longPress.ts'
import type { Size } from '../lib/geometry.ts'
import type { Card, CardSide } from '../types.ts'
import CardFace from './CardFace.tsx'
import FlipCard from './FlipCard.tsx'
import SideMark from './SideMark.tsx'

const translate = createTranslator(en, 'en')

/** A restored picture that is not made yet. */
function isWaiting(card: Card, side: CardSide): boolean {
  return side === 'front'
    ? Boolean(card.frontSrc && card.frontCrop && !card.frontProcessedSrc)
    : Boolean(card.backSrc && card.backCrop && !card.backProcessedSrc)
}

function isEmptySide(card: Card, side: CardSide): boolean {
  const hasImage =
    side === 'front'
      ? Boolean(card.frontSrc || card.frontProcessedSrc)
      : Boolean(card.backSrc || card.backProcessedSrc)
  return !hasImage && !hasBackground(card, side)
}

function sideLabel(card: Card, side: CardSide, number: number): string {
  const key = isEmptySide(card, side)
    ? `deck.tile.${side}.empty` as const
    : hasBackground(card, side)
      ? `deck.tile.${side}.color` as const
      : `deck.tile.${side}.picture` as const
  return translate(key, { number })
}

type CardTileProps = {
  card: Card
  number: number
  cardSize: Size
  side: CardSide
  direction: TurnDirection
  delayMs: number
  width: number
  height: number
  locale: string
  /** Small copies of pictures, keyed by picture URL. */
  thumbnails: ReadonlyMap<string, string>
  disabled: boolean
  selecting: boolean
  checked: boolean
  highlighted: boolean
  restoring: boolean
  longPress: ReturnType<typeof createLongPress>
  onSelect: (cardId: string, side: CardSide) => void
  onFlip?: (cardId: string, direction?: TurnDirection) => void
  onToggle?: (cardId: string) => void
  onLongPress?: (cardId: string) => void
}

export default function CardTile({
  card,
  number,
  cardSize,
  side,
  direction,
  delayMs,
  width,
  height,
  locale,
  thumbnails,
  disabled,
  selecting,
  checked,
  highlighted,
  restoring,
  longPress,
  onSelect,
  onFlip,
  onToggle,
  onLongPress,
}: CardTileProps) {
  const descriptionId = useId()
  const swipeStart = useRef<{ id: number; x: number; y: number }>(undefined)
  const swiped = useRef(false)
  const label = sideLabel(card, side, number)
  const checkSize = Math.round(Math.min(26, Math.max(16, width * 0.3)))

  function endPress(event: PointerEvent) {
    const start = swipeStart.current
    swipeStart.current = undefined
    // A long press already did its work.
    const held = longPress.hasFired()
    longPress.cancel()
    if (!start || start.id !== event.pointerId || held || disabled || !onFlip) return
    const turn = swipeDirection(event.clientX - start.x, event.clientY - start.y)
    if (!turn) return
    swiped.current = true
    onFlip(card.id, turn)
  }

  function cancelPress() {
    swipeStart.current = undefined
    longPress.cancel()
  }

  function renderFace(faceSide: CardSide) {
    const picture = faceSide === 'front' ? card.frontProcessedSrc : card.backProcessedSrc
    const bordered = !isEmptySide(card, faceSide) && !checked
    return (
      <>
        <span
          className={`absolute inset-0 overflow-hidden rounded-[inherit] ${
            checked ? 'brightness-75' : ''
          } ${card.quantity === 0 ? 'opacity-50' : ''}`}
        >
          {restoring && isWaiting(card, faceSide) ? (
            <span
              data-picture-waiting
              className="block h-full w-full bg-[#2c3547] motion-safe:animate-pulse"
            />
          ) : (
            <CardFace
              card={card}
              side={faceSide}
              cardSize={cardSize}
              source={picture ? thumbnails.get(picture) : undefined}
              showBleedRing={card.bleedMode === 'COLOR'}
              className="h-full w-full"
              alt={sideLabel(card, faceSide, number)}
            />
          )}
        </span>
        <span aria-hidden="true" className="card-3d-shade" />
        {bordered && (
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-[inherit] border border-[#2c3547]"
          />
        )}
        {checked && (
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-[inherit] border-[3px] border-[#8f7bff]"
          />
        )}
        {highlighted && (
          <span
            aria-hidden="true"
            data-new-card
            className="absolute inset-0 rounded-[inherit] border-4 border-[#8f7bff] motion-safe:animate-pulse"
          />
        )}
      </>
    )
  }

  return (
    <div className="deck-tile relative" style={{ width: `${width}px`, height: `${height}px` }}>
      <button
        data-card-tile
        data-card-id={card.id}
        aria-label={label}
        aria-describedby={card.quantity === 0 ? descriptionId : undefined}
        aria-keyshortcuts={onFlip ? 'F' : undefined}
        role={selecting ? 'checkbox' : undefined}
        aria-checked={selecting ? checked : undefined}
        className="relative block h-full w-full min-w-0 touch-pan-y select-none rounded-[5px] border-0 bg-transparent p-0 text-left [-webkit-touch-callout:none] [&_img]:pointer-events-none"
        type="button"
        disabled={disabled}
        onPointerDown={(event) => {
          swiped.current = false
          swipeStart.current = undefined
          if (!event.isPrimary) {
            longPress.cancel()
          } else if (event.button === 0 && !disabled) {
            if (event.pointerType !== 'mouse') {
              swipeStart.current = {
                id: event.pointerId,
                x: event.clientX,
                y: event.clientY,
              }
            }
            longPress.down(
              event.clientX,
              event.clientY,
              selecting || !onLongPress ? undefined : () => onLongPress(card.id),
            )
          }
        }}
        onPointerMove={(event) => longPress.move(event.clientX, event.clientY)}
        onPointerUp={endPress}
        onPointerCancel={cancelPress}
        onPointerLeave={cancelPress}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (event.key.toLowerCase() !== 'f' || !onFlip) return
          if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
          event.preventDefault()
          onFlip(card.id)
        }}
        onClick={(event) => {
          // The release after a swipe or a long press must not act as a tap.
          if (swiped.current && event.detail > 0) return
          if (longPress.takeClick(event.detail)) return
          if (selecting) onToggle?.(card.id)
          else onSelect(card.id, side)
        }}
      >
        <FlipCard
          side={side}
          direction={direction}
          delayMs={delayMs}
          width={width}
          scale={checked ? 0.86 : 0.94}
          renderFace={renderFace}
        />
        <SideMark side={side} width={width} height={height} />
        {selecting && (
          <span
            aria-hidden="true"
            data-check-circle
            className={`pointer-events-none absolute left-[3px] top-[3px] flex items-center justify-center rounded-full border-2 border-white shadow-[0_0_0_1.5px_#10141c] ${
              checked ? 'bg-[#6a48f5]' : 'bg-[#10141c]/50'
            }`}
            style={{ width: `${checkSize}px`, height: `${checkSize}px` }}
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
            id={descriptionId}
            data-not-printing-badge
            className="absolute right-1 top-1 rounded-full border border-[#a3adc2] bg-[#10141c] px-1.5 text-xs font-semibold text-[#e8ecf4]"
          >
            <span aria-hidden="true">{formatNumber(0, locale)}</span>
            <span className="sr-only">{translate('deck.tile.notPrinting')}</span>
          </span>
        )}
        {card.quantity > 1 && (
          <span
            aria-label={translate('card.copyCount.output', { count: card.quantity })}
            className="absolute right-1 top-1 rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-content"
          >
            {formatNumber(card.quantity, locale)}
          </span>
        )}
      </button>
      {onFlip && !selecting && showFlipButton(width) && (
        <button
          aria-label={translate('deck.tile.flip', { number })}
          className="card-flip-button absolute bottom-0 right-0 flex h-11 w-11 items-center justify-center rounded-full"
          type="button"
          disabled={disabled}
          onClick={() => onFlip(card.id, side === 'front' ? 1 : -1)}
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#a3adc2] bg-[#10141c]/85 text-[#e8ecf4]">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 10a8 8 0 0 1 14-3l2 2M20 4v5h-5M20 14a8 8 0 0 1-14 3l-2-2M4 20v-5h5" />
            </svg>
          </span>
        </button>
      )}
    </div>
  )
}
