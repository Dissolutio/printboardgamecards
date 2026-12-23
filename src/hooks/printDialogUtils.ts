import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import type { PrintMode } from '../lib/printSummary.ts'

const translate = createTranslator(en, 'en')

export function printableCardCount(
  cardCount: number,
  missingCardCount: number,
): number {
  return Math.max(0, cardCount - missingCardCount)
}

export function twoSidedWindowSetting(printMode: PrintMode): string {
  return translate(
    printMode === 'ONE_SIDE_GLUE' ? 'print.twoSided.off' : 'print.twoSided.on',
  )
}

export function showCardOrientation(printMode: PrintMode): boolean {
  return printMode === 'ONE_SIDE_GLUE'
}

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
