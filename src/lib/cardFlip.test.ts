import { describe, expect, it } from 'vitest'
import {
  FLIP_MS,
  cardSideOf,
  deckSide,
  flipAll,
  flipCard,
  initialFlipState,
  nextAngle,
  pruneFlips,
  swipeDirection,
  waveDelay,
} from './cardFlip.ts'

const ids = ['a', 'b', 'c']

describe('card flip state', () => {
  it('flips one card and reports a mixed deck', () => {
    const state = flipCard(initialFlipState(), 'b', ids, -1)

    expect(cardSideOf(state, 'a')).toBe('front')
    expect(cardSideOf(state, 'b')).toBe('back')
    expect(state.directions.get('b')).toBe(-1)
    expect(deckSide(state)).toBe('mixed')
    expect(deckSide(flipCard(state, 'b', ids))).toBe('front')
  })

  it('uses one side for the deck when every card is flipped', () => {
    const state = ids.reduce((value, id) => flipCard(value, id, ids), initialFlipState())

    expect(deckSide(state)).toBe('back')
    expect(cardSideOf(state, 'new')).toBe('back')
  })

  it('clears single flips when all cards are set to one side', () => {
    const state = flipAll('back')

    expect(state.flipped.size).toBe(0)
    expect(state.wave).toBe(true)
    expect(cardSideOf(state, 'a')).toBe('back')
  })

  it('forgets deleted cards', () => {
    const state = flipCard(initialFlipState(), 'b', ids)

    expect(pruneFlips(state, ids)).toBe(state)
    expect(pruneFlips(state, ['a', 'c']).flipped.size).toBe(0)
    expect(deckSide(pruneFlips(state, ['b']))).toBe('back')
  })
})

describe('card turning', () => {
  it('turns through the edge in the asked direction', () => {
    expect(nextAngle(15, 'back', 1)).toBe(165)
    expect(nextAngle(15, 'back', -1)).toBe(-195)
    expect(nextAngle(165, 'front', 1)).toBe(375)
    expect(nextAngle(165, 'front', -1)).toBe(15)
  })

  it('keeps a wave under 600 ms for any deck', () => {
    for (const count of [1, 2, 9, 54, 500]) {
      expect(waveDelay(count - 1, count) + FLIP_MS).toBeLessThan(600)
    }
  })

  it('reads only sideways movement as a swipe', () => {
    expect(swipeDirection(40, 5)).toBe(1)
    expect(swipeDirection(-40, 5)).toBe(-1)
    expect(swipeDirection(10, 0)).toBeUndefined()
    expect(swipeDirection(30, 40)).toBeUndefined()
  })
})
