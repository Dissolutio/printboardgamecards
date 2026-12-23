import { describe, expect, it } from 'vitest'
import { createCard } from './cardOps.ts'
import { isBlankDeck, pruneIds, toggleId } from './selection.ts'

describe('card selection', () => {
  it('adds and removes an id', () => {
    expect([...toggleId(new Set(['a']), 'b')]).toEqual(['a', 'b'])
    expect([...toggleId(new Set(['a']), 'a')]).toEqual([])
  })

  it('drops ids that are gone and keeps the same set otherwise', () => {
    const ids = new Set(['a', 'b'])
    expect(pruneIds(ids, [createCard('a'), createCard('b')])).toBe(ids)
    expect([...pruneIds(ids, [createCard('b')])]).toEqual(['b'])
  })

  it('knows a blank deck', () => {
    expect(isBlankDeck([createCard('a')])).toBe(true)
    expect(isBlankDeck([createCard('a'), createCard('b')])).toBe(false)
    expect(isBlankDeck([{ ...createCard('a'), frontSrc: 'blob:x' }])).toBe(false)
  })
})
