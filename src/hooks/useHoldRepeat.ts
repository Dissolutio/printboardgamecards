import {
  useEffect,
  useRef,
  type MouseEvent,
  type PointerEvent,
} from 'react'
import { repeatDelay } from '../lib/holdRepeat.ts'

/**
 * Button handlers that act once on press and then repeat faster while held.
 * A keyboard press acts once. Holding a key uses the system key repeat.
 */
export function useHoldRepeat(onStep: () => void, disabled: boolean) {
  const timer = useRef<number | undefined>(undefined)
  const step = useRef(onStep)

  useEffect(() => {
    step.current = onStep
  }, [onStep])

  function stop() {
    window.clearTimeout(timer.current)
  }

  useEffect(() => {
    if (disabled) stop()
    return stop
  }, [disabled])

  return {
    onPointerDown(event: PointerEvent<HTMLButtonElement>) {
      if (event.button !== 0) return
      stop()
      let repeats = 0
      const run = () => {
        step.current()
        repeats += 1
        timer.current = window.setTimeout(run, repeatDelay(repeats))
      }
      run()
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onBlur: stop,
    onContextMenu(event: MouseEvent) {
      event.preventDefault()
    },
    onClick(event: MouseEvent) {
      if (event.detail === 0) step.current()
    },
  }
}
