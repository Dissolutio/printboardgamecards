import type { CardSide } from '../types.ts'

/** How far a resting card is turned. A front leans right and a back leans left. */
export const LEAN_DEG = 15
export const FLIP_MS = 350
/** The longest time between the first and the last card of a wave. */
export const WAVE_SPREAD_MS = 220
export const SWIPE_MIN_PX = 24

/** 1 turns the near surface to the right, -1 turns it to the left. */
export type TurnDirection = 1 | -1

export type FlipState = {
  /** The side of every card that is not flipped. */
  side: CardSide
  flipped: ReadonlySet<string>
  /** The turn direction of cards that the user flipped one at a time. */
  directions: ReadonlyMap<string, TurnDirection>
  /** The last change came from the control for all cards. */
  wave: boolean
}

export function initialFlipState(side: CardSide = 'front'): FlipState {
  return { side, flipped: new Set(), directions: new Map(), wave: false }
}

export function otherSide(side: CardSide): CardSide {
  return side === 'front' ? 'back' : 'front'
}

export function cardSideOf(state: FlipState, cardId: string): CardSide {
  return state.flipped.has(cardId) ? otherSide(state.side) : state.side
}

export function deckSide(state: FlipState): CardSide | 'mixed' {
  return state.flipped.size === 0 ? state.side : 'mixed'
}

/** When every card is flipped, that side becomes the side of the deck. */
function normalize(state: FlipState, cardIds: readonly string[]): FlipState {
  if (cardIds.length === 0 || !cardIds.every((id) => state.flipped.has(id))) return state
  return { ...state, side: otherSide(state.side), flipped: new Set() }
}

export function flipCard(
  state: FlipState,
  cardId: string,
  cardIds: readonly string[],
  direction?: TurnDirection,
): FlipState {
  const flipped = new Set(state.flipped)
  if (!flipped.delete(cardId)) flipped.add(cardId)
  const directions = new Map(state.directions)
  if (direction) directions.set(cardId, direction)
  else directions.delete(cardId)
  return normalize({ ...state, flipped, directions, wave: false }, cardIds)
}

export function flipAll(side: CardSide): FlipState {
  return { ...initialFlipState(side), wave: true }
}

/** Forgets cards that are gone. Returns the same object when nothing changed. */
export function pruneFlips(state: FlipState, cardIds: readonly string[]): FlipState {
  const existing = new Set(cardIds)
  const gone = [...state.flipped, ...state.directions.keys()].some((id) => !existing.has(id))
  const next = gone
    ? {
        ...state,
        flipped: new Set([...state.flipped].filter((id) => existing.has(id))),
        directions: new Map([...state.directions].filter(([id]) => existing.has(id))),
      }
    : state
  return normalize(next, cardIds)
}

/** The next resting angle for a side, reached by turning in one direction. */
export function nextAngle(
  current: number,
  side: CardSide,
  direction: TurnDirection,
): number {
  const rest = restAngle(side)
  const turns =
    direction === 1
      ? Math.floor((current - rest) / 360) + 1
      : Math.ceil((current - rest) / 360) - 1
  return rest + turns * 360
}

export function restAngle(side: CardSide): number {
  return side === 'front' ? LEAN_DEG : 180 - LEAN_DEG
}

export function waveDelay(index: number, count: number): number {
  if (count < 2) return 0
  return Math.round(index * Math.min(35, WAVE_SPREAD_MS / (count - 1)))
}

/** A sideways swipe, or undefined for a tap or a vertical movement. */
export function swipeDirection(dx: number, dy: number): TurnDirection | undefined {
  if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return undefined
  return dx > 0 ? 1 : -1
}
