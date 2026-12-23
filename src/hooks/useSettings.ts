import { useState } from 'react'
import {
  CARD_PRESETS,
  PAPER,
  type PieceOrientation,
} from '../lib/geometry.ts'
import { exportModeFor, type SavedPrintMode } from '../lib/printMode.ts'

export type PaperName = keyof typeof PAPER
export type PresetName = keyof typeof CARD_PRESETS
export type { ExportMode } from '../lib/printMode.ts'

export function useSettings() {
  const [presetName, setPresetName] = useState<PresetName>('POKER')
  const [paperName, setPaperName] = useState<PaperName>('LETTER')
  const [printMode, setPrintMode] = useState<SavedPrintMode>('TWO_SIDES_HAND')
  const [pieceOrientation, setPieceOrientation] = useState<PieceOrientation>('AUTO')

  return {
    presetName,
    setPresetName,
    paperName,
    setPaperName,
    printMode,
    setPrintMode,
    exportMode: exportModeFor(printMode),
    pieceOrientation,
    setPieceOrientation,
  }
}
