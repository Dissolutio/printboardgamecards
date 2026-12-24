import type { PrintMode } from '../lib/printSummary.ts'
import { exportModeFor, type ExportMode, type SavedPrintMode } from '../lib/printMode.ts'

export function usePrintMode({
  printMode,
  updateSettings,
  denseOffered,
  cricutOffered,
}: {
  printMode: SavedPrintMode
  updateSettings: (settings: { printMode: SavedPrintMode; exportMode: ExportMode }) => void
  denseOffered: boolean
  cricutOffered: boolean
}) {
  function handlePrintModeChange(nextMode: PrintMode) {
    updateSettings({ printMode: nextMode, exportMode: exportModeFor(nextMode) })
  }

  // A card size or paper without this layout falls back to accurate.
  const unavailable =
    (printMode === 'TWO_SIDES_DENSE' && !denseOffered) ||
    (printMode === 'TWO_SIDES_MACHINE' && !cricutOffered)

  return {
    printMode: unavailable ? ('TWO_SIDES_HAND' as const) : printMode,
    handlePrintModeChange,
  }
}
