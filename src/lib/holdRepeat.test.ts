import { describe, expect, it } from 'vitest'
import { repeatDelay } from './holdRepeat.ts'

describe('repeatDelay', () => {
  it('waits, then repeats faster, down to a limit', () => {
    expect(repeatDelay(1)).toBe(400)
    expect(repeatDelay(2)).toBe(160)
    expect(repeatDelay(8)).toBeLessThan(repeatDelay(4))
    expect(repeatDelay(500)).toBe(30)
  })
})
