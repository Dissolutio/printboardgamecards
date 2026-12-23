import { useEffect, useRef, useState } from 'react'
import type { ExportMode } from './useSettings.ts'
import type { PrintMode } from '../lib/printSummary.ts'

export function usePrintMode({
  exportMode,
  isLoadingProject,
  updateSettings,
  denseOffered,
}: {
  denseOffered: boolean
  exportMode: ExportMode
  isLoadingProject: boolean
  updateSettings: (settings: { exportMode: ExportMode }) => void
}) {
  const projectLoadInProgress = useRef(false)
  const requestedPrintMode = useRef<PrintMode | undefined>(undefined)
  const previousExportMode = useRef(exportMode)
  const [printMode, setPrintMode] = useState<PrintMode>(() =>
    exportMode === 'DUPLEX' ? 'TWO_SIDES_HAND' : 'ONE_SIDE_GLUE',
  )

  function handlePrintModeChange(nextMode: PrintMode) {
    if (nextMode === 'TWO_SIDES_MACHINE') return
    const nextExportMode =
      nextMode === 'ONE_SIDE_GLUE' ? 'PRINT_GLUE' : 'DUPLEX'
    if (nextExportMode !== exportMode) {
      requestedPrintMode.current = nextMode
    }
    setPrintMode(nextMode)
    updateSettings({ exportMode: nextExportMode })
  }

  useEffect(() => {
    if (isLoadingProject) {
      projectLoadInProgress.current = true
      return
    }

    if (projectLoadInProgress.current) {
      setPrintMode(exportMode === 'DUPLEX' ? 'TWO_SIDES_HAND' : 'ONE_SIDE_GLUE')
      projectLoadInProgress.current = false
      requestedPrintMode.current = undefined
      previousExportMode.current = exportMode
      return
    }

    if (previousExportMode.current === exportMode) return
    previousExportMode.current = exportMode

    if (requestedPrintMode.current) {
      requestedPrintMode.current = undefined
      return
    }

    setPrintMode(exportMode === 'DUPLEX' ? 'TWO_SIDES_HAND' : 'ONE_SIDE_GLUE')
  }, [exportMode, isLoadingProject])

  // A card size or paper without a dense layout falls back to accurate.
  return {
    printMode:
      printMode === 'TWO_SIDES_DENSE' && !denseOffered
        ? ('TWO_SIDES_HAND' as const)
        : printMode,
    handlePrintModeChange,
  }
}
