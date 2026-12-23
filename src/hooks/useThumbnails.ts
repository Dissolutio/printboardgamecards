import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import {
  createThumbnailStore,
  thumbnailSize,
  THUMBNAIL_SIZE,
} from '../lib/thumbnailStore.ts'
import type { Card } from '../types.ts'

async function renderThumbnail(sourceUrl: string): Promise<Blob> {
  const response = await fetch(sourceUrl)
  // Every card preset is taller than wide, so the height is the long side.
  // The browser resizes away from the main thread.
  const image = await createImageBitmap(await response.blob(), {
    resizeHeight: THUMBNAIL_SIZE,
    resizeQuality: 'high',
  })
  const size = thumbnailSize(image.width, image.height)
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No canvas context.')
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, size.width, size.height)
  image.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) =>
      blob ? resolve(blob) : reject(new Error('No thumbnail.')),
    ),
  )
}

/** Thumbnails for every processed picture in the deck, keyed by picture URL. */
export function useThumbnails(cards: Card[]) {
  const [store] = useState(() =>
    createThumbnailStore({ render: renderThumbnail }),
  )
  const sources = useMemo(
    () =>
      cards
        .flatMap((card) => [card.frontProcessedSrc, card.backProcessedSrc])
        .filter((url): url is string => url !== undefined),
    [cards],
  )
  const key = sources.join('\n')

  useEffect(() => {
    store.setSources(key ? key.split('\n') : [])
  }, [store, key])
  useEffect(() => () => store.setSources([]), [store])

  return useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  )
}
