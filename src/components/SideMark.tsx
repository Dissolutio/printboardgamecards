import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import type { CardSide } from '../types.ts'

const translate = createTranslator(en, 'en')

/**
 * A letter that names the side: dark on white for a front, white on dark for a
 * back. A symbol here could look like a suit on a playing card.
 */
export default function SideMark({
  side,
  width,
  height,
}: {
  side: CardSide
  /** The tile size. The mark moves in with the card, which is turned. */
  width: number
  height: number
}) {
  const isFront = side === 'front'

  return (
    <span
      aria-hidden="true"
      data-side-mark={side}
      className={`pointer-events-none absolute flex h-4 min-w-[14px] items-center justify-center rounded-[4px] border px-[2px] text-[11px] font-bold leading-none ${
        isFront
          ? 'border-[#10141c] bg-white text-[#10141c]'
          : 'border-white bg-[#10141c] text-white'
      }`}
      style={{
        left: `${Math.round(width * 0.05) + 2}px`,
        bottom: `${Math.round(height * 0.05) + 2}px`,
      }}
    >
      {translate(isFront ? 'deck.tile.mark.front' : 'deck.tile.mark.back')}
    </span>
  )
}
