import {
  quantityLabel,
} from '../lib/deck.ts'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'

type QuantityDirection = -1 | 1
const translate = createTranslator(en, 'en')

type QuantityStepperProps = {
  quantity: number
  cardLabel: string
  groupLabel?: string
  decreaseLabel?: string
  increaseLabel?: string
  disabled?: boolean
  onStep: (direction: QuantityDirection) => void
}

export default function QuantityStepper({
  quantity,
  cardLabel,
  groupLabel,
  decreaseLabel,
  increaseLabel,
  disabled = false,
  onStep,
}: QuantityStepperProps) {
  return (
    <div
      className="join join-sm"
      role="group"
      aria-label={groupLabel ?? translate('quantityStepper.group', { card: cardLabel })}
    >
      <button
        className="btn join-item h-11 min-h-11"
        type="button"
        disabled={disabled}
        aria-label={decreaseLabel ?? translate('quantityStepper.decrease', { card: cardLabel })}
        title={decreaseLabel ?? translate('quantityStepper.decrease', { card: cardLabel })}
        onClick={() => onStep(-1)}
      >
        −
      </button>
      <output
        className="join-item inline-flex h-11 min-w-16 items-center justify-center whitespace-nowrap border-y border-[#2c3547] bg-[#1f2633] px-2 text-center text-xs"
        aria-label={quantityLabel(quantity)}
      >
        {quantityLabel(quantity)}
      </output>
      <button
        className="btn join-item h-11 min-h-11"
        type="button"
        disabled={disabled}
        aria-label={increaseLabel ?? translate('quantityStepper.increase', { card: cardLabel })}
        title={increaseLabel ?? translate('quantityStepper.increase', { card: cardLabel })}
        onClick={() => onStep(1)}
      >
        +
      </button>
    </div>
  )
}
