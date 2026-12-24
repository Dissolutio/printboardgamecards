import { describe, expect, it } from 'vitest'
import { exportModeFor, printModeFor } from './printMode.ts'

describe('print mode', () => {
  it('keeps the dense mode', () => {
    expect(printModeFor('DUPLEX', 'TWO_SIDES_DENSE')).toBe('TWO_SIDES_DENSE')
    expect(printModeFor('DUPLEX', 'TWO_SIDES_MACHINE')).toBe('TWO_SIDES_MACHINE')
    expect(exportModeFor('TWO_SIDES_DENSE')).toBe('DUPLEX')
  })

  it('opens old saves as accurate or glue', () => {
    expect(printModeFor('DUPLEX')).toBe('TWO_SIDES_HAND')
    expect(printModeFor('PRINT_GLUE')).toBe('ONE_SIDE_GLUE')
  })

  it('ignores a value that does not agree with the export mode', () => {
    expect(printModeFor('PRINT_GLUE', 'TWO_SIDES_DENSE')).toBe('ONE_SIDE_GLUE')
    expect(printModeFor('DUPLEX', 'something')).toBe('TWO_SIDES_HAND')
  })
})
