import type { SVGAttributes } from 'react'
import { DEFAULT_BLEED, type Size } from '../lib/geometry.ts'
import type { PreviewPage, PreviewPlacement } from '../lib/printSummary.ts'
import { artworkFrame } from '../lib/pieceArtwork.ts'
import { hasBackground, pieceFills } from '../lib/piece.ts'
import { CRICUT_MARK_COLOR } from '../lib/cricut.ts'
import type { Card, CardSide } from '../types.ts'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'

const translate = createTranslator(en, 'en')

export type PageSlot = {
  key: string
  popped: boolean
  attributes: SVGAttributes<SVGGElement> & Record<`data-${string}`, string | number>
}

type PageDrawingProps = {
  page: PreviewPage
  paper: Size
  cards: Card[]
  className?: string
  sideOverride?: CardSide
  /** Small pictures keyed by processed picture URL. */
  thumbnails?: ReadonlyMap<string, string>
  /** True when cards are turned on the page. */
  rotated?: boolean
  selectedCardId?: string
  /** Makes every card on the page a control. */
  slot?: (indexOnPage: number) => PageSlot
}

function CardOnPage({
  placement,
  card,
  side,
  thumbnails,
  rotated,
}: {
  placement: PreviewPlacement
  card: Card | undefined
  side: CardSide
  thumbnails?: ReadonlyMap<string, string>
  rotated: boolean
}) {
  const source =
    side === 'front' ? card?.frontProcessedSrc : card?.backProcessedSrc
  const thumbnail = source ? thumbnails?.get(source) : undefined
  const background = card ? hasBackground(card, side) : false
  // Plain colors stand for a picture until its thumbnail is ready.
  const waiting = source !== undefined && thumbnail === undefined
  const placeholder = side === 'front' ? '#a7b5ca' : '#5940b8'
  const frame = artworkFrame(placement, card?.bleedMode ?? 'IMAGE', rotated)
  const { box, trim, image } = frame
  const fills =
    card && (background || thumbnail) ? pieceFills(card, side) : []

  return (
    <>
      <rect
        x={placement.x}
        y={placement.y}
        width={placement.width}
        height={placement.height}
        fill={waiting ? placeholder : '#ffffff'}
      />
      {fills.length > 0 && (
        <g
          transform={
            frame.rotation
              ? `rotate(${frame.rotation} ${box.x + box.width / 2} ${box.y + box.height / 2})`
              : undefined
          }
        >
          {/* A nested svg clips the picture to the painted area. */}
          <svg
            x={box.x}
            y={box.y}
            width={box.width}
            height={box.height}
            viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
            preserveAspectRatio="none"
          >
            {fills.map((fill, index) => (
              <rect
                key={`${fill.rect}-${index}`}
                {...(fill.rect === 'trim' ? trim : box)}
                fill={fill.color}
              />
            ))}
            {thumbnail && (
              <image
                href={thumbnail}
                {...image}
                preserveAspectRatio="none"
              />
            )}
          </svg>
        </g>
      )}
    </>
  )
}

export default function PageDrawing({
  page,
  paper,
  cards,
  className = '',
  sideOverride,
  thumbnails,
  rotated = false,
  selectedCardId,
  slot,
}: PageDrawingProps) {
  const cardsById = new Map(cards.map((card) => [card.id, card]))

  return (
    <svg
      className={`block h-auto w-full rounded-[2px] bg-[#f6f4ee] ${className}`}
      viewBox={`0 0 ${paper.width} ${paper.height}`}
      role={slot ? 'group' : 'img'}
      aria-label={translate('print.pageDrawing.label', {
        number: page.pageNumber,
      })}
    >
      {page.placements.map((placement, index) => {
        const side =
          sideOverride ?? (placement.side === 'BACK' ? 'back' : 'front')
        const interactive = slot?.(index)
        const selected = placement.cardId === selectedCardId
        const bleed = Math.min(
          placement.paintedBleed ?? DEFAULT_BLEED,
          placement.width / 2,
          placement.height / 2,
        )
        // Dense cards share their cut lines, so outline the cut line.
        const bounds = placement.edges
          ? artworkFrame(placement, 'IMAGE', false).trim
          : {
              x: placement.x,
              y: placement.y,
              width: placement.width,
              height: placement.height,
            }

        return (
          <g
            key={interactive?.key ?? `${placement.cardId}-${index}`}
            className={interactive ? 'page-card' : undefined}
            {...interactive?.attributes}
          >
            <g className={interactive?.popped ? 'page-card-pop' : undefined}>
              <g opacity={selectedCardId && !selected ? 0.55 : undefined}>
                <CardOnPage
                  placement={placement}
                  card={cardsById.get(placement.cardId)}
                  side={side}
                  thumbnails={thumbnails}
                  rotated={rotated}
                />
                <rect
                  {...bounds}
                  fill="none"
                  stroke={side === 'front' ? '#71839d' : '#392386'}
                  strokeWidth={Math.max(1, placement.width / 100)}
                />
              </g>
              {selected && (
                <rect
                  data-selected-outline
                  {...bounds}
                  fill="none"
                  stroke="#6a48f5"
                  strokeWidth={3}
                  vectorEffect="non-scaling-stroke"
                />
              )}
              {interactive && (
                <rect
                  className="page-card-focus"
                  x={placement.x + bleed}
                  y={placement.y + bleed}
                  width={placement.width - 2 * bleed}
                  height={placement.height - 2 * bleed}
                  fill="none"
                  stroke="#ffd978"
                  strokeWidth={3}
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </g>
          </g>
        )
      })}
      {page.marks && (
        <path data-cricut-marks d={page.marks} fill={CRICUT_MARK_COLOR} />
      )}
    </svg>
  )
}
