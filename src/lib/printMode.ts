import type { PrintMode } from './printSummary.ts'

/** The print modes that a deck can keep. */
export type SavedPrintMode = PrintMode
export type ExportMode = 'PRINT_GLUE' | 'DUPLEX'

export function exportModeFor(printMode: SavedPrintMode): ExportMode {
  return printMode === 'ONE_SIDE_GLUE' ? 'PRINT_GLUE' : 'DUPLEX'
}

/**
 * The print mode of saved settings. Older saves have only the export mode. A
 * value that does not agree with the export mode is ignored, because an older
 * version of the app can change one and keep the other.
 */
export function printModeFor(exportMode: ExportMode, printMode?: unknown): SavedPrintMode {
  if (
    (printMode === 'ONE_SIDE_GLUE' ||
      printMode === 'TWO_SIDES_HAND' ||
      printMode === 'TWO_SIDES_DENSE' ||
      printMode === 'TWO_SIDES_MACHINE') &&
    exportModeFor(printMode) === exportMode
  ) {
    return printMode
  }
  return exportMode === 'DUPLEX' ? 'TWO_SIDES_HAND' : 'ONE_SIDE_GLUE'
}
