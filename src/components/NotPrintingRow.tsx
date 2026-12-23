import type { Size } from '../lib/geometry.ts'
import type { Card } from '../types.ts'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import CardFace from './CardFace.tsx'

const translate = createTranslator(en, 'en')
const TARGET = 44

/** Cards with 0 copies are on no page. This row is the way back. */
export default function NotPrintingRow({
  cards,
  numbers,
  cardSize,
  thumbnails,
  selectedCardId,
  onSelect,
}: {
  /** The cards with 0 copies. */
  cards: Card[]
  numbers: ReadonlyMap<string, number>
  cardSize: Size
  thumbnails: ReadonlyMap<string, string>
  selectedCardId?: string
  onSelect: (cardId: string, fromKeyboard: boolean) => void
}) {
  const faceWidth = Math.min(
    TARGET - 4,
    ((TARGET - 2) * cardSize.width) / cardSize.height,
  )

  return (
    <div
      className="flex shrink-0 items-center gap-2 border-t border-base-300 pl-4 pr-2 sm:pl-5"
      role="group"
      aria-label={translate('print.off.group')}
      data-not-printing
    >
      <p className="m-0 shrink-0 text-xs leading-tight">
        <strong className="block">{translate('print.off.title')}</strong>
        <span className="text-base-content/70">
          {translate('print.off.count', { count: cards.length })}
        </span>
      </p>
      <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto p-1">
        {cards.map((card) => {
          const source = card.frontProcessedSrc
          return (
            <button
              key={card.id}
              data-off-card={card.id}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md border-2 p-0 ${
                selectedCardId === card.id
                  ? 'border-[#8f7bff]'
                  : 'border-transparent'
              }`}
              type="button"
              aria-pressed={selectedCardId === card.id}
              aria-label={translate('print.off.card', {
                number: numbers.get(card.id) ?? 0,
              })}
              onClick={(event) => onSelect(card.id, event.detail === 0)}
            >
              <span
                className="block ring-1 ring-[#55617a]"
                aria-hidden="true"
                style={{ width: faceWidth }}
              >
                <CardFace
                  card={card}
                  side="front"
                  cardSize={cardSize}
                  showBleedRing={card.bleedMode === 'COLOR'}
                  source={source ? thumbnails.get(source) : undefined}
                  alt=""
                />
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
