import { useEffect, useRef, type ReactNode } from 'react'

const REPEAT_DELAY_MS = 400
const REPEAT_EVERY_MS = 80

/** A button that steps once per press and repeats while it is held. */
export default function RepeatButton({
  label,
  onStep,
  children,
}: {
  label: string
  onStep: () => void
  children: ReactNode
}) {
  const timer = useRef<number | undefined>(undefined)
  const step = useRef(onStep)

  useEffect(() => {
    step.current = onStep
  }, [onStep])

  function stop() {
    window.clearTimeout(timer.current)
  }

  function repeat(delay: number) {
    timer.current = window.setTimeout(() => {
      step.current()
      repeat(REPEAT_EVERY_MS)
    }, delay)
  }

  useEffect(() => stop, [])

  return (
    <button
      aria-label={label}
      className="btn btn-outline h-12 min-h-12 w-14 touch-none select-none border-[#2c3547] bg-[#1f2633] p-0"
      type="button"
      onPointerDown={(event) => {
        if (event.button !== 0) return
        stop()
        step.current()
        repeat(REPEAT_DELAY_MS)
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(event) => event.preventDefault()}
      // A click from the keyboard has no pointer press.
      onClick={(event) => {
        if (event.detail === 0) onStep()
      }}
    >
      {children}
    </button>
  )
}
