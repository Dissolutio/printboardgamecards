export type DeckGrid = {
  columns: number
  tileWidth: number
  tileHeight: number
  scrolls: boolean
}

export function showAddCardLabel(tileWidth: number) {
  return tileWidth >= 72
}

/** A flip button needs a tile that is about twice its own width. */
export function showFlipButton(tileWidth: number) {
  return tileWidth >= 90
}

export function calculateDeckGrid({
  tileCount,
  width,
  height,
  aspectRatio,
  gap,
  minTileWidth = 44,
  maxTileWidth = Infinity,
}: {
  tileCount: number
  width: number
  height: number
  aspectRatio: number
  gap: number
  minTileWidth?: number
  maxTileWidth?: number
}): DeckGrid {
  if (
    !Number.isInteger(tileCount) ||
    tileCount < 1 ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width < 0 ||
    height < 0 ||
    !Number.isFinite(aspectRatio) ||
    aspectRatio <= 0 ||
    !Number.isFinite(gap) ||
    gap < 0 ||
    !Number.isFinite(minTileWidth) ||
    minTileWidth <= 0 ||
    (maxTileWidth !== Infinity &&
      (!Number.isFinite(maxTileWidth) || maxTileWidth < minTileWidth))
  ) {
    throw new RangeError('Deck grid dimensions must be valid positive values.')
  }

  const maxColumns = Math.max(
    1,
    Math.floor((width + gap) / (minTileWidth + gap)),
  )
  const phoneWidthLimit = width < 700 ? Math.max(minTileWidth, (width - gap) / 2) : Infinity
  let best: DeckGrid | undefined

  for (let columns = 1; columns <= Math.min(tileCount, maxColumns); columns += 1) {
    const rows = Math.ceil(tileCount / columns)
    const tileWidth = Math.min(
      (width - gap * (columns - 1)) / columns,
      ((height - gap * (rows - 1)) / rows) * aspectRatio,
      phoneWidthLimit,
      maxTileWidth,
    )
    if (tileWidth < minTileWidth) continue

    if (
      !best ||
      tileWidth > best.tileWidth ||
      (tileWidth === best.tileWidth && columns > best.columns)
    ) {
      best = {
        columns,
        tileWidth,
        tileHeight: tileWidth / aspectRatio,
        scrolls: false,
      }
    }
  }

  if (best) return best

  const columns = Math.min(tileCount, maxColumns)
  const tileWidth = Math.max(
    minTileWidth,
    Math.min(
      (width - gap * (columns - 1)) / columns,
      phoneWidthLimit,
      maxTileWidth,
    ),
  )

  return {
    columns,
    tileWidth,
    tileHeight: tileWidth / aspectRatio,
    scrolls: true,
  }
}
