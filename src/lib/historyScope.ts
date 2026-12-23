import { canRedo, canUndo, type History } from './history.ts'

// Limits undo and redo to the edits made since a screen was opened.
export type HistoryScope = { floor: number; redoDepth: number }

export function historyPosition(history: History): number {
  return (history.dropped ?? 0) + history.past.length
}

export function openScope(history: History): HistoryScope {
  return { floor: historyPosition(history), redoDepth: 0 }
}

export function canUndoInScope(history: History, scope?: HistoryScope): boolean {
  return canUndo(history) && (!scope || historyPosition(history) > scope.floor)
}

export function canRedoInScope(history: History, scope?: HistoryScope): boolean {
  return canRedo(history) && (!scope || scope.redoDepth > 0)
}
