import { describe, expect, it } from 'vitest'
import { commit, createHistory, redo, undo, type HistorySnapshot } from './history.ts'
import {
  canRedoInScope,
  canUndoInScope,
  historyPosition,
  openScope,
} from './historyScope.ts'

const snapshot = (quantity: number): HistorySnapshot => ({
  cards: [
    {
      id: 'a',
      bleedMode: 'IMAGE',
      frontBackground: { enabled: false, color: '#ffffff' },
      backBackground: { enabled: false, color: '#ffffff' },
      bleedColor: '#ffffff',
      quantity,
    },
  ],
  settings: {
    presetName: 'POKER',
    paperName: 'LETTER',
    exportMode: 'DUPLEX',
    pieceOrientation: 'AUTO',
  },
})

describe('history scope', () => {
  it('does not undo edits made before the screen opened', () => {
    let history = commit(createHistory(snapshot(1)), snapshot(2), { now: 1 })
    const scope = openScope(history)
    expect(canUndoInScope(history, scope)).toBe(false)
    expect(canUndoInScope(history)).toBe(true)
    history = commit(history, snapshot(3), { now: 2000 })
    expect(canUndoInScope(history, scope)).toBe(true)
    expect(canUndoInScope(undo(history), scope)).toBe(false)
  })

  it('redoes only what was undone inside the scope', () => {
    const history = undo(commit(createHistory(snapshot(1)), snapshot(2), { now: 1 }))
    expect(canRedoInScope(history, openScope(history))).toBe(false)
    expect(canRedoInScope(history, { floor: 0, redoDepth: 1 })).toBe(true)
    expect(canRedoInScope(redo(history), { floor: 0, redoDepth: 1 })).toBe(false)
  })

  it('keeps counting after old steps are dropped', () => {
    let history = createHistory(snapshot(0))
    for (let step = 1; step <= 60; step += 1) {
      history = commit(history, snapshot(step), { now: step * 1000 })
    }
    expect(historyPosition(history)).toBe(60)
    const scope = openScope(history)
    history = commit(history, snapshot(99), { now: 99_000 })
    expect(canUndoInScope(history, scope)).toBe(true)
    expect(canUndoInScope(undo(history), scope)).toBe(false)
  })
})
