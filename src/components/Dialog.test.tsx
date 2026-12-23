import { describe, expect, it, vi } from 'vitest'
import {
  cardTileForFocus,
  handleTopmostDialogEscape,
  keepDialogFocusInside,
} from './dialogFocus.ts'

describe('shared Dialog focus behavior', () => {
  it('returns focus to the dialog when the active element leaves it', () => {
    const focusedElement = {} as Element
    const dialog = {
      contains: vi.fn((element: Element) => element === focusedElement),
      focus: vi.fn(),
    } as unknown as HTMLElement

    keepDialogFocusInside(dialog, {} as Element)
    expect(dialog.focus).toHaveBeenCalledOnce()

    vi.mocked(dialog.focus).mockClear()
    keepDialogFocusInside(dialog, focusedElement)
    expect(dialog.focus).not.toHaveBeenCalled()
  })

  it('Escape closes only the topmost dialog', () => {
    const underlyingDialog = {} as HTMLElement
    const confirmDialog = {} as HTMLElement
    const closeUnderlying = vi.fn()
    const closeConfirm = vi.fn()
    const event = {
      key: 'Escape',
      preventDefault: vi.fn(),
    }

    handleTopmostDialogEscape(
      event,
      underlyingDialog,
      [underlyingDialog, confirmDialog],
      closeUnderlying,
    )
    expect(closeUnderlying).not.toHaveBeenCalled()
    expect(event.preventDefault).not.toHaveBeenCalled()

    handleTopmostDialogEscape(
      event,
      confirmDialog,
      [underlyingDialog, confirmDialog],
      closeConfirm,
    )
    expect(closeConfirm).toHaveBeenCalledOnce()
    expect(event.preventDefault).toHaveBeenCalledOnce()
  })

  it('returns focus to the tile of the last card shown', () => {
    const first = { dataset: { cardId: 'card-1' } }
    const lastShown = { dataset: { cardId: 'card-3' } }

    expect(cardTileForFocus([first, lastShown], 'card-3', 0)).toBe(lastShown)
    expect(cardTileForFocus([first], 'deleted-card', 0)).toBe(first)
  })
})
