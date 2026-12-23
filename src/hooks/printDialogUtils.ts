import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'

const translate = createTranslator(en, 'en')

export function missingCardsWarning(count: number): string | undefined {
  return count > 0
    ? translate('print.warning.missing', { count })
    : undefined
}

export function restoreAlignButtonFocus(
  isPrintOpen: boolean,
  alignButton: () => HTMLButtonElement | null,
  requestFrame: (callback: FrameRequestCallback) => number,
): void {
  if (isPrintOpen) {
    requestFrame(() => alignButton()?.focus())
  }
}
