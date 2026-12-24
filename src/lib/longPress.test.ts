import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createLongPress } from './longPress.ts'

describe('createLongPress', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('fires after the delay and swallows only the next pointer click', () => {
    const onLongPress = vi.fn()
    const press = createLongPress()
    press.down(0, 0, onLongPress)
    vi.advanceTimersByTime(449)
    expect(onLongPress).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(onLongPress).toHaveBeenCalledTimes(1)
    expect(press.takeClick(1)).toBe(true)
    expect(press.takeClick(1)).toBe(false)
  })

  it('never swallows a keyboard click or a click after a new press', () => {
    const press = createLongPress()
    press.down(0, 0, () => {})
    vi.advanceTimersByTime(450)
    expect(press.takeClick(0)).toBe(false)
    press.down(0, 0, () => {})
    vi.advanceTimersByTime(450)
    press.down(0, 0)
    expect(press.takeClick(1)).toBe(false)
  })

  it('is cancelled by movement past the limit or by cancel', () => {
    const onLongPress = vi.fn()
    const press = createLongPress()
    press.down(0, 0, onLongPress)
    press.move(8, 8)
    vi.advanceTimersByTime(450)
    press.down(0, 0, onLongPress)
    press.cancel()
    vi.advanceTimersByTime(450)
    expect(onLongPress).not.toHaveBeenCalled()

    press.down(0, 0, onLongPress)
    press.move(6, 6)
    vi.advanceTimersByTime(450)
    expect(onLongPress).toHaveBeenCalledTimes(1)
  })
})

describe('long press state', () => {
  it('reports that the press was held until the next press', () => {
    vi.useFakeTimers()
    const press = createLongPress(100)
    press.down(0, 0, () => {})
    expect(press.hasFired()).toBe(false)
    vi.advanceTimersByTime(100)
    expect(press.hasFired()).toBe(true)
    press.down(0, 0)
    expect(press.hasFired()).toBe(false)
    vi.useRealTimers()
  })
})
