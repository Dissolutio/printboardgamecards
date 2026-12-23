import { View } from '@react-pdf/renderer'
import { denseCutMarks } from '../lib/denseLayout.ts'
import CardPiece from './CardPiece.tsx'
import CropMarks from './CropMarks.tsx'
import type { Size } from '../lib/geometry.ts'
import type { Placement } from '../lib/layout.ts'
import type { Card, CardSide } from '../types.ts'

type PrintPageProps = {
  placements: Placement[]
  cards: Card[]
  cardSize: Size
  side: CardSide
  drawCropMarks: boolean
}

export default function PrintPage({
  placements,
  cards,
  cardSize,
  side,
  drawCropMarks,
}: PrintPageProps) {
  const cardsById = new Map(cards.map((card) => [card.id, card]))

  return (
    <>
      {placements.map((placement, index) => {
        const card = cardsById.get(placement.cardId)
        if (!card) return null

        return (
          <CardPiece
            key={`piece-${index}`}
            card={card}
            placement={placement}
            cardSize={cardSize}
            side={side}
            clipToPaintedRect={placement.edges !== undefined}
          />
        )
      })}
      {drawCropMarks &&
        placements.map((placement, index) =>
          placement.edges ? null : (
            <CropMarks
              key={`crop-marks-${index}`}
              placement={placement}
              cardSize={cardSize}
            />
          ),
        )}
      {drawCropMarks &&
        denseCutMarks(placements.filter(({ edges }) => edges)).map(
          (mark, index) => (
            <View
              key={`cut-mark-${index}`}
              style={{
                position: 'absolute',
                ...mark,
                backgroundColor: '#000000',
              }}
            />
          ),
        )}
    </>
  )
}
