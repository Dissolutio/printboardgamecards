export const LONG_PRESS_MS = 450
export const LONG_PRESS_SLOP_PX = 10

/** Tracks one press at a time and reports when it is held still. */
export function createLongPress(delayMs = LONG_PRESS_MS, slopPx = LONG_PRESS_SLOP_PX) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let startX = 0
  let startY = 0
  let fired = false

  function cancel() {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
  }

  return {
    cancel,
    /** True after the press was held long enough, until the next press. */
    hasFired: () => fired,
    down(x: number, y: number, onLongPress?: () => void) {
      cancel()
      fired = false
      if (!onLongPress) return
      startX = x
      startY = y
      timer = setTimeout(() => {
        timer = undefined
        fired = true
        onLongPress()
      }, delayMs)
    },
    move(x: number, y: number) {
      if (Math.hypot(x - startX, y - startY) > slopPx) cancel()
    },
    /**
     * True when this click is the release of a long press. A keyboard click has
     * a detail of 0 and is never swallowed.
     */
    takeClick(detail: number): boolean {
      const swallow = fired && detail > 0
      fired = false
      return swallow
    },
  }
}
