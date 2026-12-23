import type { CardSide } from '../types.ts'

export default function EmptyFace({ side }: { side: CardSide }) {
  const isFront = side === 'front'

  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
      preserveAspectRatio="none"
      viewBox="0 0 100 140"
    >
      <rect
        x="1.5"
        y="1.5"
        width="97"
        height="137"
        rx="4"
        fill="#1b2130"
        stroke="rgba(185,172,255,.55)"
        strokeWidth="2"
      />
      {isFront ? (
        <>
          <text
            x="50"
            y="91"
            fill="rgba(185,172,255,.55)"
            fontSize="60"
            fontWeight="600"
            textAnchor="middle"
          >
            ?
          </text>
          <text
            x="10"
            y="21"
            fill="rgba(185,172,255,.55)"
            fontSize="13"
            fontWeight="600"
          >
            ?
          </text>
          <text
            x="10"
            y="21"
            fill="rgba(185,172,255,.55)"
            fontSize="13"
            fontWeight="600"
            transform="rotate(180 50 70)"
          >
            ?
          </text>
        </>
      ) : (
        <>
          <rect
            x="9"
            y="9"
            width="82"
            height="122"
            rx="4"
            fill="none"
            stroke="rgba(185,172,255,.35)"
            strokeWidth="1.5"
          />
          <text
            x="50"
            y="91"
            fill="rgba(185,172,255,.55)"
            fontSize="60"
            fontWeight="600"
            textAnchor="middle"
          >
            ?
          </text>
        </>
      )}
    </svg>
  )
}
