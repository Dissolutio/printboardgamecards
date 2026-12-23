import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { FLIP_MS, nextAngle, restAngle, type TurnDirection } from '../lib/cardFlip.ts'
import type { CardSide } from '../types.ts'

type FlipCardProps = {
  side: CardSide
  direction: TurnDirection
  delayMs: number
  width: number
  scale: number
  renderFace: (side: CardSide) => ReactNode
}

const SIDES: CardSide[] = ['front', 'back']

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

/**
 * A card that leans to show its side and turns over when the side changes. The
 * hidden face is made only while the card turns.
 */
export default function FlipCard({
  side,
  direction,
  delayMs,
  width,
  scale,
  renderFace,
}: FlipCardProps) {
  const [view, setView] = useState(() => ({
    side,
    angle: restAngle(side),
    turning: false,
  }))
  const pending = view.side !== side
  const reduced = pending && prefersReducedMotion()

  function turned(current: typeof view) {
    if (current.side === side) return current
    return {
      side,
      angle: nextAngle(current.angle, side, direction),
      turning: !reduced,
    }
  }

  if (pending && (delayMs === 0 || reduced)) setView(turned(view))

  // A wave waits here, so that the cards are not all made in one frame.
  const turnLater = useEffectEvent(() => setView(turned))
  useEffect(() => {
    if (!pending) return
    const timer = window.setTimeout(turnLater, delayMs)
    return () => window.clearTimeout(timer)
  }, [pending, delayMs])

  useEffect(() => {
    if (!view.turning) return
    const timer = window.setTimeout(
      () => setView((current) => ({ ...current, turning: false })),
      FLIP_MS + 50,
    )
    return () => window.clearTimeout(timer)
  }, [view.turning, view.angle])

  return (
    <span
      className="card-3d"
      data-turning={view.turning || undefined}
      style={{
        transform: `perspective(${Math.round(width * 3)}px) rotateY(${view.angle}deg) scale(${scale})`,
        transitionDuration: `${FLIP_MS}ms`,
      }}
    >
      {SIDES.filter((value) => view.turning || value === view.side).map((value) => (
        <span
          key={value}
          className="card-3d-face"
          data-face={value}
          aria-hidden={value !== view.side || undefined}
        >
          {renderFace(value)}
        </span>
      ))}
    </span>
  )
}
