import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { useHoldRepeat } from '../hooks/useHoldRepeat.ts'
import type { Size } from '../lib/geometry.ts'
import { clampQuantity, MAX_COPIES, minusStep } from '../lib/deck.ts'
import type { Card, CardSide } from '../types.ts'
import { formatNumber, parseLocaleNumber } from '../i18n/numbers.ts'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import CardFace from './CardFace.tsx'

const translate = createTranslator(en, 'en')
const BUTTON = 'btn h-12 min-h-12 w-12 shrink-0 touch-manipulation select-none p-0 text-2xl'

export type QuantityUpdate = number | ((current: number) => number)

type CopiesReadoutProps = {
  card: Card
  number: number
  side: CardSide
  cardSize: Size
  thumbnails: ReadonlyMap<string, string>
  disabled: boolean
  plusRef: RefObject<HTMLButtonElement | null>
  onChange: (update: QuantityUpdate) => void
  onClose: () => void
}

export default function CopiesReadout({
  card,
  number,
  side,
  cardSize,
  thumbnails,
  disabled,
  plusRef,
  onChange,
  onClose,
}: CopiesReadoutProps) {
  const [draft, setDraft] = useState<string>()
  const locale = new Intl.NumberFormat().resolvedOptions().locale
  const atMin = card.quantity <= 0
  const atMax = card.quantity >= MAX_COPIES
  const minusRef = useRef<HTMLButtonElement>(null)
  const decrease = useHoldRepeat(
    (repeated) => {
      let changed = true
      onChange((current) => {
        const next = minusStep(current, repeated)
        changed = next !== current
        return next
      })
      return changed
    },
    disabled || atMin,
  )
  const increase = useHoldRepeat(
    () => onChange((current) => current + 1),
    disabled || atMax,
  )
  const source =
    side === 'front' ? card.frontProcessedSrc : card.backProcessedSrc
  const cardLabel = translate('print.copies.card', { number })

  // The minus button turns off at 0. Keep keyboard focus in the bar.
  useLayoutEffect(() => {
    if (atMin && document.activeElement === minusRef.current) {
      plusRef.current?.focus()
    }
  }, [atMin, plusRef])

  function commit() {
    if (draft === undefined) return
    const value = parseLocaleNumber(draft, locale)
    if (value !== undefined && Number.isInteger(value)) {
      onChange(clampQuantity(value))
    }
    setDraft(undefined)
  }

  return (
    <div
      className="flex shrink-0 items-center gap-1.5 border-t border-base-300 bg-[#1f2633] px-3 py-2"
      role="group"
      aria-label={translate('print.copies.group', { number })}
      data-copies-readout
    >
      <div className="w-8 shrink-0" aria-hidden="true">
        <CardFace
          card={card}
          side={side}
          cardSize={cardSize}
          showBleedRing={card.bleedMode === 'COLOR'}
          source={source ? thumbnails.get(source) : undefined}
          alt=""
        />
      </div>
      <p className="m-0 min-w-0 flex-1 text-sm leading-tight">
        <strong className="block">{cardLabel}</strong>
        {atMin && (
          <span className="block text-xs text-[#ffd978]">
            {translate('print.copies.none')}
          </span>
        )}
      </p>
      <button
        {...decrease}
        ref={minusRef}
        className={BUTTON}
        type="button"
        disabled={disabled || atMin}
        aria-label={translate('quantityStepper.decrease', { card: cardLabel })}
      >
        −
      </button>
      {draft === undefined ? (
        <button
          className="btn btn-ghost h-12 min-h-12 w-14 shrink-0 p-0 text-2xl"
          type="button"
          disabled={disabled}
          aria-label={translate('print.copies.type', { count: card.quantity })}
          onClick={() => setDraft(String(card.quantity))}
        >
          <span aria-live="polite" data-copy-count>
            {formatNumber(card.quantity, locale)}
          </span>
        </button>
      ) : (
        <input
          autoFocus
          className="input h-12 w-14 shrink-0 px-1 text-center text-xl"
          type="text"
          inputMode="numeric"
          enterKeyHint="done"
          maxLength={3}
          aria-label={translate('print.copies.input')}
          value={draft}
          data-copies-input
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              commit()
            } else if (event.key === 'Escape') {
              // Cancel typing only. The readout stays open.
              event.preventDefault()
              event.stopPropagation()
              setDraft(undefined)
            }
          }}
        />
      )}
      <button
        {...increase}
        ref={plusRef}
        className={BUTTON}
        type="button"
        disabled={disabled || atMax}
        aria-label={translate('quantityStepper.increase', { card: cardLabel })}
      >
        +
      </button>
      <button
        className={`${BUTTON} btn-primary ml-1`}
        type="button"
        aria-label={translate('print.copies.done')}
        onClick={onClose}
      >
        <span aria-hidden="true">✓</span>
      </button>
    </div>
  )
}
