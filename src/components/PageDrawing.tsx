import { DEFAULT_BLEED, type Size } from '../lib/geometry.ts'
import type { PreviewPage } from '../lib/printSummary.ts'
import { hasBackground, pieceFills } from '../lib/piece.ts'
import type { Card, CardSide } from '../types.ts'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'

const translate = createTranslator(en, 'en')

type PageDrawingProps = {
  page: PreviewPage
  paper: Size
  cards: Card[]
  className?: string
  sideOverride?: CardSide
  showCardImages?: boolean
}

export default function PageDrawing({
  page,
  paper,
  cards,
  className = '',
  sideOverride,
  showCardImages = false,
}: PageDrawingProps) {
  const cardsById = new Map(cards.map((card) => [card.id, card]))

  return (
    <svg
      className={`block h-auto w-full rounded-[2px] bg-[#f6f4ee] ${className}`}
      viewBox={`0 0 ${paper.width} ${paper.height}`}
      role="img"
      aria-label={translate('print.pageDrawing.label', {
        number: page.pageNumber,
      })}
    >
      {page.placements.map((placement, index) => {
        const card = cardsById.get(placement.cardId)
        const side =
          sideOverride ?? (placement.side === 'BACK' ? 'back' : 'front')
        const source =
          side === 'front' ? card?.frontProcessedSrc : card?.backProcessedSrc
        const fill = side === 'front' ? '#a7b5ca' : '#5940b8'
        const stroke = side === 'front' ? '#71839d' : '#392386'
        const bleed = Math.min(
          placement.paintedBleed ?? DEFAULT_BLEED,
          placement.width / 2,
          placement.height / 2,
        )
        const sideFills =
          card && hasBackground(card, side) ? pieceFills(card, side) : []

        return (
          <g key={`${placement.cardId}-${index}`}>
            <rect
              x={placement.x}
              y={placement.y}
              width={placement.width}
              height={placement.height}
              fill={fill}
            />
            {sideFills.map((background, fillIndex) => {
              const inset = background.rect === 'trim' ? bleed : 0
              return (
                <rect
                  key={`${background.rect}-${fillIndex}`}
                  x={placement.x + inset}
                  y={placement.y + inset}
                  width={placement.width - inset * 2}
                  height={placement.height - inset * 2}
                  fill={background.color}
                />
              )
            })}
            {showCardImages && source && (
              <image
                href={source}
                x={placement.x}
                y={placement.y}
                width={placement.width}
                height={placement.height}
                preserveAspectRatio="none"
              />
            )}
            <rect
              x={placement.x}
              y={placement.y}
              width={placement.width}
              height={placement.height}
              fill="none"
              stroke={stroke}
              strokeWidth={Math.max(1, placement.width / 100)}
            />
          </g>
        )
      })}
    </svg>
  )
}
