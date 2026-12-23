import { describe, expect, it, vi } from 'vitest'
import {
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
})
