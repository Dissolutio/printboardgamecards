import { useEffect, useRef, useState } from 'react'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import { calculateDeckGrid, showAddCardLabel } from '../lib/deckGrid.ts'
import { cardSideOf, waveDelay, type FlipState, type TurnDirection } from '../lib/cardFlip.ts'
import { createLongPress } from '../lib/longPress.ts'
import { isBlankDeck } from '../lib/selection.ts'
import type { Size } from '../lib/geometry.ts'
import type { Card, CardSide } from '../types.ts'
import CardTile from './CardTile.tsx'
import { useThumbnails } from '../hooks/useThumbnails.ts'
import { THUMBNAIL_SIZE } from '../lib/thumbnailStore.ts'

const translate = createTranslator(en, 'en')
const GRID_GAP = 6
const NO_CARDS: Card[] = []

type CardListProps = {
  cards: Card[]
  cardSize: Size
  side: CardSide
  /** Cards that show the other side. Without it every card shows `side`. */
  flips?: FlipState
  onFlip?: (cardId: string, direction?: TurnDirection) => void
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
  flips,
  onFlip,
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
  // Small tiles use small copies, so that turning many cards stays smooth.
  const pixelRatio = typeof window === 'undefined' ? 1 : window.devicePixelRatio
  const smallTiles = grid.tileHeight * pixelRatio <= THUMBNAIL_SIZE
  const thumbnails = useThumbnails(smallTiles ? cards : NO_CARDS)
  const tileWidth = `${grid.tileWidth}px`
  const tileHeight = `${grid.tileHeight}px`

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
            const cardSide = flips ? cardSideOf(flips, card.id) : side
            return (
              <CardTile
                key={card.id}
                card={card}
                number={index + 1}
                cardSize={cardSize}
                side={cardSide}
                direction={flips?.directions.get(card.id) ?? (cardSide === 'back' ? 1 : -1)}
                delayMs={flips?.wave ? waveDelay(index, cards.length) : 0}
                width={grid.tileWidth}
                height={grid.tileHeight}
                locale={locale}
                thumbnails={thumbnails.urls}
                disabled={disabled}
                selecting={selecting}
                checked={selection?.has(card.id) ?? false}
                highlighted={highlightIds?.has(card.id) ?? false}
                restoring={restoring}
                longPress={longPress}
                onSelect={onSelect}
                onFlip={onFlip}
                onToggle={onToggle}
                onLongPress={onLongPress}
              />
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
