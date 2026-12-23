import {
  addCalibration,
  calibrationFromObserved,
  clampCalibration,
  type CalibrationMm,
} from './calibration.ts'
import type { Size } from './geometry.ts'
import type { PrinterProfile } from './printerProfiles.ts'

export const CORNERS = ['topLeft', 'topRight', 'bottomLeft', 'bottomRight'] as const
export type Corner = (typeof CORNERS)[number]

/**
 * Where the back mark is, seen from the front. Stored in tenths of a
 * millimetre so that repeated steps stay exact. Positive is right and down.
 */
export type Reading = { x: number; y: number }

export type CornerReadings = {
  byCorner: Partial<Record<Corner, Reading>>
  last?: Corner
}

export const EMPTY_READINGS: CornerReadings = { byCorner: {} }
const MAX_TENTHS = 100

function clampTenths(value: number): number {
  return Math.min(MAX_TENTHS, Math.max(-MAX_TENTHS, Math.round(value)))
}

/** A corner that was not adjusted follows the last adjusted corner. */
export function readingFor(readings: CornerReadings, corner: Corner): Reading {
  return (
    readings.byCorner[corner] ??
    (readings.last ? readings.byCorner[readings.last] : undefined) ?? { x: 0, y: 0 }
  )
}

export function setReading(
  readings: CornerReadings,
  corner: Corner,
  reading: Reading,
): CornerReadings {
  return {
    byCorner: {
      ...readings.byCorner,
      [corner]: { x: clampTenths(reading.x), y: clampTenths(reading.y) },
    },
    last: corner,
  }
}

/** The average of the adjusted corners, in millimetres. */
export function averageReadingMm(readings: CornerReadings): { xMm: number; yMm: number } {
  const adjusted = CORNERS.flatMap((corner) => readings.byCorner[corner] ?? [])
  if (adjusted.length === 0) return { xMm: 0, yMm: 0 }

  const mean = (values: number[]) =>
    values.reduce((sum, value) => sum + value, 0) / values.length / 10
  return {
    xMm: mean(adjusted.map(({ x }) => x)),
    yMm: mean(adjusted.map(({ y }) => y)),
  }
}

/**
 * The total correction. A reading is measured on a page that already had a
 * correction, so it is added to that correction and not to any other one.
 */
export function totalCorrection(
  sheetCorrection: CalibrationMm,
  reading: { xMm: number; yMm: number },
): CalibrationMm {
  return clampCalibration(
    addCalibration(sheetCorrection, calibrationFromObserved(reading.xMm, reading.yMm)),
  )
}

/** The last calibration page that the app made. */
export type PrintedSheet = CalibrationMm & {
  profileId: string
  paper: Size
  card: Size
}

export const PRINTED_SHEET_STORAGE_KEY = 'printboardgamecards.calibrationSheet'

function isSize(value: unknown): value is Size {
  const size = value as Size | null
  return (
    typeof size === 'object' &&
    size !== null &&
    Number.isFinite(size.width) &&
    Number.isFinite(size.height)
  )
}

export function recordPrintedSheet({
  profile,
  paper,
  card,
}: {
  profile: PrinterProfile
  paper: Size
  card: Size
}): void {
  storePrintedSheet({
    profileId: profile.id,
    offsetXmm: profile.offsetXmm,
    offsetYmm: profile.offsetYmm,
    paper: { width: paper.width, height: paper.height },
    card: { width: card.width, height: card.height },
  })
}

/**
 * Also used on save, so that reading the same page twice gives the same result
 * when the app did not record that page.
 */
export function storePrintedSheet(sheet: PrintedSheet): void {
  try {
    globalThis.localStorage.setItem(PRINTED_SHEET_STORAGE_KEY, JSON.stringify(sheet))
  } catch {
    // Without storage the wizard uses the correction of the selected printer.
  }
}

/** The recorded page, or the page that the selected printer would get now. */
export function loadPrintedSheet(fallback: {
  profile: PrinterProfile
  paper: Size
  card: Size
}): PrintedSheet {
  try {
    const serialized = globalThis.localStorage.getItem(PRINTED_SHEET_STORAGE_KEY)
    const sheet = JSON.parse(serialized ?? 'null') as PrintedSheet | null
    if (
      sheet &&
      typeof sheet.profileId === 'string' &&
      Number.isFinite(sheet.offsetXmm) &&
      Number.isFinite(sheet.offsetYmm) &&
      isSize(sheet.paper) &&
      isSize(sheet.card)
    ) {
      return sheet
    }
  } catch {
    // Unreadable data is the same as no data.
  }
  const { profile, paper, card } = fallback
  return {
    profileId: profile.id,
    offsetXmm: profile.offsetXmm,
    offsetYmm: profile.offsetYmm,
    paper,
    card,
  }
}
