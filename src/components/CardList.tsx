import { useEffect, useRef, useState } from 'react'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import { formatNumber } from '../i18n/numbers.ts'
import { calculateDeckGrid, showAddCardLabel } from '../lib/deckGrid.ts'
import { hasBackground } from '../lib/piece.ts'
import type { Size } from '../lib/geometry.ts'
import type { Card, CardSide } from '../types.ts'
import CardFace from './CardFace.tsx'

const translate = createTranslator(en, 'en')
const GRID_GAP = 6

type CardListProps = {
  cards: Card[]
  cardSize: Size
  side: CardSide
  disabled: boolean
  onAdd: () => void
  onSelect: (cardId: string, side: CardSide) => void
  onStartStarterDeck: () => void
}

function isBlankDeck(cards: Card[]): boolean {
  return (
    cards.length === 1 &&
    !cards[0]?.frontSrc &&
    !cards[0]?.backSrc &&
    !hasBackground(cards[0]!, 'front') &&
    !hasBackground(cards[0]!, 'back')
  )
}

export default function CardList({
  cards,
  cardSize,
  side,
  disabled,
  onAdd,
  onSelect,
  onStartStarterDeck,
}: CardListProps) {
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

            return (
              <button
                key={card.id}
                data-card-tile
                data-card-id={card.id}
                aria-label={label}
                className={`relative min-w-0 overflow-hidden rounded-[5px] bg-[#1b2130] p-0 text-left ${
                  isEmpty ? 'border-0' : 'border border-[#2c3547]'
                }`}
                type="button"
                disabled={disabled}
                style={{ width: tileWidth, height: tileHeight }}
                onClick={() => onSelect(card.id, side)}
              >
                <CardFace
                  card={card}
                  side={side}
                  cardSize={cardSize}
                  showBleedRing={card.bleedMode === 'COLOR'}
                  className="h-full w-full"
                  alt={label}
                />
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
            className="flex min-w-0 flex-col items-center justify-center gap-1 rounded-[5px] border-2 border-dashed border-[#55617a] bg-transparent p-1 text-center text-sm text-[#a3adc2]"
            type="button"
            disabled={disabled}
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
    </section>
  )
}
