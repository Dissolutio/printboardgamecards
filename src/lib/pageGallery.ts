import type { Size } from './geometry.ts'
import type { PreviewPage } from './printSummary.ts'

/** One copy of one card side on one page. */
export type GallerySlot = {
  cardId: string
  side: 'FRONT' | 'BACK'
  /** Which copy of this card side this is, counted from 0 across all pages. */
  copy: number
  pageIndex: number
  indexOnPage: number
}

export type GallerySlots = {
  all: GallerySlot[]
  /** Index in `all` of the first slot of each page. */
  pageStarts: number[]
}

export type CardSelection = Pick<GallerySlot, 'cardId' | 'side' | 'copy'>

export function slotKey({ cardId, side, copy }: CardSelection): string {
  return `${side}-${cardId}-${copy}`
}

export function gallerySlots(pages: PreviewPage[]): GallerySlots {
  const all: GallerySlot[] = []
  const pageStarts: number[] = []
  const counts = new Map<string, number>()
  pages.forEach((page, pageIndex) => {
    pageStarts.push(all.length)
    page.placements.forEach(({ cardId, side }, indexOnPage) => {
      const key = `${side} ${cardId}`
      const copy = counts.get(key) ?? 0
      counts.set(key, copy + 1)
      all.push({ cardId, side, copy, pageIndex, indexOnPage })
    })
  })
  return { all, pageStarts }
}

export type GalleryMetrics = {
  /** Pages that stay together: 2 for the front and back of a sheet. */
  pagesPerGroup: 1 | 2
  groupsPerRow: number
  pagesPerRow: number
  pageWidth: number
  rowHeight: number
}

export const GALLERY_GAP = 8
export const GALLERY_GROUP_PADDING = 4
export const GALLERY_LABEL_HEIGHT = 20
const MAX_PAGE_WIDTH = 240

export function galleryMetrics({
  width,
  paper,
  paired,
}: {
  width: number
  paper: Size
  paired: boolean
}): GalleryMetrics {
  const pagesPerGroup = paired ? 2 : 1
  const groupsPerRow = paired
    ? width >= 700 ? 2 : 1
    : width >= 900 ? 5 : width >= 700 ? 4 : width >= 500 ? 3 : 2
  const pagesPerRow = groupsPerRow * pagesPerGroup
  const padding = paired ? groupsPerRow * 2 * GALLERY_GROUP_PADDING : 0
  const free = width - padding - (pagesPerRow - 1) * GALLERY_GAP
  const pageWidth = Math.max(
    0,
    Math.min(MAX_PAGE_WIDTH, Math.floor(free / pagesPerRow)),
  )
  const pageHeight = Math.ceil((pageWidth * paper.height) / paper.width)
  const rowHeight =
    pageHeight +
    GALLERY_LABEL_HEIGHT +
    (paired ? 2 * GALLERY_GROUP_PADDING : 0) +
    GALLERY_GAP

  return { pagesPerGroup, groupsPerRow, pagesPerRow, pageWidth, rowHeight }
}

export function visibleRows({
  scrollTop,
  height,
  rowHeight,
  rowCount,
  overscan = 1,
}: {
  scrollTop: number
  height: number
  rowHeight: number
  rowCount: number
  overscan?: number
}): { first: number; end: number } {
  if (rowCount <= 0 || rowHeight <= 0) return { first: 0, end: 0 }
  const top = Math.min(rowCount - 1, Math.max(0, Math.floor(scrollTop / rowHeight)))
  const bottom = Math.ceil((scrollTop + height) / rowHeight)
  return {
    first: Math.max(0, top - overscan),
    end: Math.min(rowCount, Math.max(bottom, top + 1) + overscan),
  }
}

/**
 * The scroll position that keeps the selected card in the same place after the
 * number of copies changes. Returns the old position when the selected card is
 * not on screen.
 */
export function anchoredScrollTop({
  before,
  after,
  cardId,
  anchor,
  scrollTop,
  height,
  rowHeight,
  pagesPerRow,
}: {
  before: GallerySlot[]
  after: GallerySlot[]
  cardId: string
  /** The copy that the person tapped. */
  anchor?: Pick<GallerySlot, 'side' | 'copy'>
  scrollTop: number
  height: number
  rowHeight: number
  pagesPerRow: number
}): number {
  const rowOf = (slot: GallerySlot) => Math.floor(slot.pageIndex / pagesPerRow)
  const onScreen = (slot: GallerySlot) => {
    const top = rowOf(slot) * rowHeight
    return slot.cardId === cardId && top + rowHeight > scrollTop && top < scrollTop + height
  }
  const tapped = anchor
    ? before.find(
        (slot) =>
          slot.cardId === cardId &&
          slot.side === anchor.side &&
          slot.copy === anchor.copy,
      )
    : undefined
  const watched = tapped && onScreen(tapped) ? tapped : before.find(onScreen)
  if (!watched) return scrollTop

  // A removed copy is replaced by the last copy that is left.
  let next: GallerySlot | undefined
  for (const slot of after) {
    if (slot.cardId !== cardId || slot.side !== watched.side) continue
    if (slot.copy > watched.copy) break
    next = slot
  }
  if (!next) return scrollTop
  return Math.max(0, scrollTop + (rowOf(next) - rowOf(watched)) * rowHeight)
}

/** Arrow key movement between cards. Returns an index into the slot list. */
export function moveSlot(
  slots: GallerySlots,
  index: number,
  key: string,
  columnsOnPage: number,
): number {
  const last = slots.all.length - 1
  const clamp = (value: number) => Math.min(last, Math.max(0, value))
  if (last < 0) return 0
  if (key === 'ArrowLeft') return clamp(index - 1)
  if (key === 'ArrowRight') return clamp(index + 1)
  if (key === 'ArrowUp') return clamp(index - columnsOnPage)
  if (key === 'ArrowDown') return clamp(index + columnsOnPage)
  if (key === 'Home') return 0
  if (key === 'End') return last
  if (key === 'PageUp' || key === 'PageDown') {
    const page = slots.all[clamp(index)]!.pageIndex + (key === 'PageUp' ? -1 : 1)
    return slots.pageStarts[
      Math.min(slots.pageStarts.length - 1, Math.max(0, page))
    ]!
  }
  return clamp(index)
}
