import type { CardSide } from '../types.ts'

/** A small picture of a card: a diamond for a front, a lattice for a back. */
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
    <svg
      aria-hidden="true"
      data-side-mark={side}
      className="pointer-events-none absolute h-4 w-[14px]"
      viewBox="0 0 14 16"
      style={{
        left: `${Math.round(width * 0.05) + 2}px`,
        bottom: `${Math.round(height * 0.05) + 2}px`,
      }}
    >
      <rect
        x="0.75"
        y="0.75"
        width="12.5"
        height="14.5"
        rx={isFront ? 2.5 : 1}
        fill={isFront ? '#ffffff' : '#10141c'}
        stroke={isFront ? '#10141c' : '#ffffff'}
        strokeWidth="1.5"
      />
      {isFront ? (
        <path d="M7 3.5 10.5 8 7 12.5 3.5 8Z" fill="#10141c" />
      ) : (
        <path
          d="M2.5 4 11.5 13M2.5 9 7 13.5M7 2.5 11.5 7M11.5 3 2.5 12M7 2.5 2.5 7M11.5 8 7 13"
          stroke="#ffffff"
          strokeWidth="1.2"
        />
      )}
    </svg>
  )
}
