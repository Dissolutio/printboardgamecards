import { useEffect, useId, useRef, useState } from 'react'

/**
 * A round question mark button with a short tip. A tap toggles the tip. A mouse
 * pointer or keyboard focus shows it. Escape or a tap elsewhere closes it.
 */
export default function ChoiceTip({
  label,
  tip,
}: {
  label: string
  tip: string
}) {
  const [pinned, setPinned] = useState(false)
  const [preview, setPreview] = useState(false)
  const wrapper = useRef<HTMLSpanElement>(null)
  const id = useId()
  const open = pinned || preview

  function close() {
    setPinned(false)
    setPreview(false)
  }

  useEffect(() => {
    if (!open) return
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      close()
    }
    function handlePointer(event: PointerEvent) {
      if (!wrapper.current?.contains(event.target as Node)) close()
    }
    window.addEventListener('keydown', handleEscape, true)
    document.addEventListener('pointerdown', handlePointer, true)
    return () => {
      window.removeEventListener('keydown', handleEscape, true)
      document.removeEventListener('pointerdown', handlePointer, true)
    }
  }, [open])

  return (
    <span
      ref={wrapper}
      className="relative shrink-0"
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setPreview(true)
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') setPreview(false)
      }}
    >
      <button
        className="flex h-11 w-11 items-center justify-center rounded-full"
        type="button"
        aria-label={label}
        aria-describedby={id}
        aria-expanded={open}
        onFocus={(event) => {
          if (event.currentTarget.matches(':focus-visible')) setPreview(true)
        }}
        onBlur={close}
        onClick={() => {
          if (pinned) close()
          else setPinned(true)
        }}
      >
        <span
          className="flex h-7 w-7 items-center justify-center rounded-full border border-[#8f7bff] text-sm font-semibold text-[#b9acff]"
          aria-hidden="true"
        >
          ?
        </span>
      </button>
      {/* The padding joins the tip to the button for a mouse pointer. */}
      <span
        className="absolute bottom-full right-0 z-10 w-64 pb-1"
        hidden={!open}
      >
        <span
          id={id}
          role="tooltip"
          className="block rounded-[10px] border border-[#8f7bff] bg-[#10141c] px-3 py-2 text-left text-sm leading-5 shadow-lg"
        >
          {tip}
        </span>
      </span>
    </span>
  )
}
