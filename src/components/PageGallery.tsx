import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from 'react'
import type { Size } from '../lib/geometry.ts'
import {
  anchoredScrollTop,
  galleryMetrics,
  gallerySlots,
  moveSlot,
  visibleRows,
  slotKey,
  type CardSelection,
  GALLERY_GAP,
  type GallerySlot,
  type GallerySlots,
} from '../lib/pageGallery.ts'
import type { PreviewPage } from '../lib/printSummary.ts'
import type { Card } from '../types.ts'
import { formatNumber } from '../i18n/numbers.ts'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import PageDrawing, { type PageSlot } from './PageDrawing.tsx'

const translate = createTranslator(en, 'en')
const POP_MS = 500

/** Copies of each card on the pages, counted on the front. */
function copiesById(slots: GallerySlots): Map<string, number> {
  const counts = new Map<string, number>()
  for (const { cardId, side, copy } of slots.all) {
    if (side === 'FRONT') counts.set(cardId, copy + 1)
  }
  return counts
}

/** Remembers which copies are new, so that they can animate in. */
function useNewCopies(slots: GallerySlots) {
  const [state, setState] = useState(() => ({
    slots,
    from: new Map<string, number>(),
  }))

  if (state.slots !== slots) {
    const before = copiesById(state.slots)
    const from = new Map(state.from)
    for (const [cardId, count] of copiesById(slots)) {
      const previous = before.get(cardId) ?? 0
      if (count > previous) {
        from.set(cardId, Math.min(previous, from.get(cardId) ?? previous))
      }
    }
    setState({ slots, from })
  }

  useEffect(() => {
    if (state.from.size === 0) return
    const timer = window.setTimeout(
      () => setState((current) => ({ ...current, from: new Map() })),
      POP_MS,
    )
    return () => window.clearTimeout(timer)
  }, [state])

  return state.from
}

type PageGalleryProps = {
  pages: PreviewPage[]
  paper: Size
  cards: Card[]
  thumbnails: ReadonlyMap<string, string>
  /** The front and back of each sheet stay side by side. */
  paired: boolean
  rotated: boolean
  columnsOnPage: number
  selection?: CardSelection
  containerRef: RefObject<HTMLDivElement | null>
  onSelect: (selection: CardSelection, fromKeyboard: boolean) => void
}

export default function PageGallery({
  pages,
  paper,
  cards,
  thumbnails,
  paired,
  rotated,
  columnsOnPage,
  selection,
  containerRef,
  onSelect,
}: PageGalleryProps) {
  const [size, setSize] = useState({ width: 360, height: 600 })
  const [scrollTop, setScrollTop] = useState(0)
  const [focusIndex, setFocusIndex] = useState(0)
  const moveFocus = useRef(false)
  const scrollTopRef = useRef(0)
  const locale = new Intl.NumberFormat().resolvedOptions().locale
  const slots = useMemo(() => gallerySlots(pages), [pages])
  const newCopies = useNewCopies(slots)
  const numbers = useMemo(
    () => new Map(cards.map((card, index) => [card.id, index + 1])),
    [cards],
  )
  const metrics = galleryMetrics({ width: size.width, paper, paired })
  const { pagesPerRow, pagesPerGroup, pageWidth, rowHeight } = metrics
  const rowCount = Math.ceil(pages.length / pagesPerRow)
  const range = visibleRows({
    scrollTop,
    height: size.height,
    rowHeight,
    rowCount,
  })
  const rowOfSlot = (slot: GallerySlot) =>
    Math.floor(slot.pageIndex / pagesPerRow)

  // Only one card is a tab stop. Arrow keys move between cards.
  const focused = slots.all[focusIndex]
  const tabIndexSlot =
    focused && rowOfSlot(focused) >= range.first && rowOfSlot(focused) < range.end
      ? focusIndex
      : (slots.pageStarts[
          Math.min(
            pages.length - 1,
            Math.floor(scrollTop / Math.max(1, rowHeight)) * pagesPerRow,
          )
        ] ?? 0)

  function scrollTo(top: number) {
    const element = containerRef.current
    if (!element) return
    element.scrollTop = top
    scrollTopRef.current = element.scrollTop
    setScrollTop(element.scrollTop)
  }

  function reveal(slot: GallerySlot) {
    const element = containerRef.current
    if (!element) return
    const top = rowOfSlot(slot) * rowHeight
    const height = element.clientHeight
    if (top < element.scrollTop) scrollTo(top)
    else if (top + rowHeight > element.scrollTop + height) {
      scrollTo(Math.min(top, top + rowHeight - height))
    }
  }

  useLayoutEffect(() => {
    const element = containerRef.current
    if (!element) return
    const measure = () =>
      setSize((current) => {
        const next = {
          width: element.clientWidth - 2 * GALLERY_GAP,
          height: element.clientHeight,
        }
        return current.width === next.width && current.height === next.height
          ? current
          : next
      })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [containerRef])

  // Keep the selected card in place when the number of copies changes.
  const previousSlots = useRef(slots)
  useLayoutEffect(() => {
    const before = previousSlots.current
    previousSlots.current = slots
    if (before === slots || !selection) return
    const top = anchoredScrollTop({
      before: before.all,
      after: slots.all,
      cardId: selection.cardId,
      anchor: selection,
      scrollTop: scrollTopRef.current,
      height: size.height,
      rowHeight,
      pagesPerRow,
    })
    if (top !== scrollTopRef.current) scrollTo(top)
  })

  // The readout takes room. Keep the tapped card above it.
  const revealed = useRef<string | undefined>(undefined)
  useLayoutEffect(() => {
    if (!selection) {
      revealed.current = undefined
      return
    }
    const key = `${slotKey(selection)} ${size.height}`
    const slot = slots.all.find((item) => slotKey(item) === slotKey(selection))
    // A card with 0 copies has no slot. Show it again when it comes back.
    if (!slot) {
      revealed.current = undefined
      return
    }
    if (revealed.current === key) return
    revealed.current = key
    reveal(slot)
  })

  useLayoutEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    const slot = slots.all[focusIndex]
    if (!slot) return
    containerRef.current
      ?.querySelector<SVGGElement>(`[data-slot="${slotKey(slot)}"]`)
      ?.focus({ preventScroll: true })
  })

  function handleKeyDown(event: KeyboardEvent, index: number) {
    const slot = slots.all[index]!
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onSelect(slot, true)
      return
    }
    const next = moveSlot(slots, index, event.key, columnsOnPage)
    if (next === index) return
    event.preventDefault()
    moveFocus.current = true
    setFocusIndex(next)
    reveal(slots.all[next]!)
  }

  function pageSlot(pageIndex: number, indexOnPage: number): PageSlot {
    const index = slots.pageStarts[pageIndex]! + indexOnPage
    const slot = slots.all[index]!
    const from = newCopies.get(slot.cardId)
    return {
      key: slotKey(slot),
      popped: from !== undefined && slot.copy >= from,
      attributes: {
        role: 'button',
        tabIndex: index === tabIndexSlot ? 0 : -1,
        'data-slot': slotKey(slot),
        'data-card': slot.cardId,
        'aria-pressed': selection?.cardId === slot.cardId,
        'aria-label': translate(
          slot.side === 'FRONT'
            ? 'print.gallery.slot.front'
            : 'print.gallery.slot.back',
          { number: numbers.get(slot.cardId) ?? 0, page: pageIndex + 1 },
        ),
        onClick: (event) => {
          setFocusIndex(index)
          onSelect(slot, event.detail === 0)
        },
        onFocus: () => setFocusIndex(index),
        onKeyDown: (event) => handleKeyDown(event, index),
      },
    }
  }

  // A card with 0 copies is on no page. Do not dim the pages for it.
  const highlighted = slots.all.some(
    (slot) => slot.cardId === selection?.cardId,
  )
    ? selection?.cardId
    : undefined

  function renderPage(pageIndex: number) {
    const page = pages[pageIndex]
    if (!page) return null
    return (
      <div key={pageIndex} data-page={page.pageNumber} style={{ width: pageWidth }}>
        <PageDrawing
          page={page}
          paper={paper}
          cards={cards}
          thumbnails={thumbnails}
          rotated={rotated}
          selectedCardId={highlighted}
          slot={(indexOnPage) => pageSlot(pageIndex, indexOnPage)}
        />
        <p className="flex h-5 items-center justify-center gap-2 text-xs text-base-content/70">
          <span>{formatNumber(page.pageNumber, locale)}</span>
          {paired && (
            <span>
              {translate(
                pageIndex % 2 === 0
                  ? 'print.gallery.front'
                  : 'print.gallery.back',
              )}
            </span>
          )}
        </p>
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      className="page-gallery min-h-0 flex-1 overflow-x-hidden overflow-y-auto"
      role="group"
      aria-label={translate('print.pages.area')}
      onScroll={(event) => {
        scrollTopRef.current = event.currentTarget.scrollTop
        setScrollTop(event.currentTarget.scrollTop)
      }}
    >
      <div className="relative" style={{ height: rowCount * rowHeight }}>
        {Array.from({ length: range.end - range.first }, (_, offset) => {
          const row = range.first + offset
          return (
            <div
              key={row}
              className="absolute inset-x-0 flex justify-center"
              style={{ top: row * rowHeight, gap: GALLERY_GAP }}
            >
              {Array.from({ length: metrics.groupsPerRow }, (_, group) => {
                const first = row * pagesPerRow + group * pagesPerGroup
                if (first >= pages.length) return null
                return paired ? (
                  <div
                    key={first}
                    className="flex self-start rounded-md border border-base-300 bg-[#1f2633] p-[3px]"
                    style={{ gap: GALLERY_GAP }}
                  >
                    {renderPage(first)}
                    {renderPage(first + 1)}
                  </div>
                ) : (
                  renderPage(first)
                )
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}
