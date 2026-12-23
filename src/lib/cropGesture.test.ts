import { describe, expect, it } from 'vitest'
import { endGesture, framingChanged, startGesture } from './cropGesture.ts'

const start = { x: 0, y: 0, zoom: 1 }
const later = { x: 5, y: 0, zoom: 2 }

describe('crop gestures', () => {
  it('finishes when the only source ends', () => {
    const gesture = startGesture(undefined, 'picture', start)
    expect(endGesture(gesture, 'picture').finished).toBe(true)
  })

  it('ignores the end of a source that is not held', () => {
    const gesture = startGesture(undefined, 'slider', start)
    expect(endGesture(gesture, 'picture')).toEqual({ gesture, finished: false })
    expect(endGesture(undefined, 'picture').finished).toBe(false)
  })

  it('does not finish a slider twice', () => {
    const first = endGesture(startGesture(undefined, 'slider', start), 'slider')
    expect(endGesture(first.gesture, 'slider').finished).toBe(false)
  })

  it('clears a stuck slider on a new picture gesture and keeps its start', () => {
    const stuck = startGesture(undefined, 'slider', start)
    const pinch = startGesture(stuck, 'picture', later)
    expect(pinch).toEqual({ sources: ['picture'], start })
    expect(endGesture(pinch, 'picture').finished).toBe(true)
  })

  it('waits for all held sources', () => {
    const both = startGesture(startGesture(undefined, 'picture', start), 'keys', later)
    expect(endGesture(both, 'keys').finished).toBe(false)
  })

  it('reports only real framing changes', () => {
    expect(framingChanged(start, { ...start })).toBe(false)
    expect(framingChanged(start, later)).toBe(true)
  })
})
