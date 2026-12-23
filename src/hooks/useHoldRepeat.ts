import {
  useEffect,
  useRef,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react'
import { repeatDelay } from '../lib/holdRepeat.ts'

/**
 * Button handlers that act once on press and then repeat faster while held.
 * A keyboard press acts once. Holding a key uses the system key repeat.
 * `repeated` is false for the first step of a press. Return false to stop.
 */
export function useHoldRepeat(
  onStep: (repeated: boolean) => boolean | void,
  disabled: boolean,
) {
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
        if (step.current(repeats > 0) === false) return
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
      if (event.detail === 0) step.current(false)
    },
    onKeyDown(event: KeyboardEvent) {
      // A held Enter key clicks again and again. Count those as repeats.
      if (event.key !== 'Enter' || !event.repeat) return
      event.preventDefault()
      step.current(true)
    },
  }
}
