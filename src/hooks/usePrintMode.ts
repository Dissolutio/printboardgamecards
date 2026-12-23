import type { PrintMode } from '../lib/printSummary.ts'
import { exportModeFor, type ExportMode, type SavedPrintMode } from '../lib/printMode.ts'

export function usePrintMode({
  printMode,
  updateSettings,
  denseOffered,
}: {
  printMode: SavedPrintMode
  updateSettings: (settings: { printMode: SavedPrintMode; exportMode: ExportMode }) => void
  denseOffered: boolean
}) {
  function handlePrintModeChange(nextMode: PrintMode) {
    if (nextMode === 'TWO_SIDES_MACHINE') return
    updateSettings({ printMode: nextMode, exportMode: exportModeFor(nextMode) })
  }

  // A card size or paper without a dense layout falls back to accurate.
  return {
    printMode:
      printMode === 'TWO_SIDES_DENSE' && !denseOffered
        ? ('TWO_SIDES_HAND' as const)
        : printMode,
    handlePrintModeChange,
  }
}
