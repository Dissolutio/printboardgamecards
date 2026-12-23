const FIRST_DELAY = 400
const SLOWEST = 160
const FASTEST = 30

/**
 * Milliseconds to wait before the next repeat while a button is held.
 * `repeats` is the number of steps already made.
 */
export function repeatDelay(repeats: number): number {
  if (repeats <= 1) return FIRST_DELAY
  return Math.max(FASTEST, Math.round(SLOWEST * 0.9 ** (repeats - 2)))
}
