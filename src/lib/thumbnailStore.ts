export const THUMBNAIL_SIZE = 200

export function thumbnailSize(
  width: number,
  height: number,
  longSide = THUMBNAIL_SIZE,
): { width: number; height: number } {
  const scale = Math.min(1, longSide / Math.max(width, height, 1))
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

export type ThumbnailSnapshot = {
  urls: ReadonlyMap<string, string>
  pending: boolean
}

type StoreOptions = {
  render: (sourceUrl: string) => Promise<Blob>
  createUrl?: (blob: Blob) => string
  revokeUrl?: (url: string) => void
  concurrency?: number
}

/** Small copies of processed pictures, one per picture URL. */
export function createThumbnailStore({
  render,
  createUrl = (blob) => URL.createObjectURL(blob),
  revokeUrl = (url) => URL.revokeObjectURL(url),
  concurrency = 3,
}: StoreOptions) {
  const ready = new Map<string, string>()
  const failed = new Set<string>()
  const running = new Set<string>()
  const listeners = new Set<() => void>()
  let wanted = new Set<string>()
  let snapshot: ThumbnailSnapshot = { urls: new Map(), pending: false }

  function publish() {
    snapshot = {
      urls: new Map(ready),
      pending: [...wanted].some((url) => !ready.has(url) && !failed.has(url)),
    }
    for (const listener of listeners) listener()
  }

  function pump() {
    for (const url of wanted) {
      if (running.size >= concurrency) return
      if (ready.has(url) || failed.has(url) || running.has(url)) continue
      running.add(url)
      void render(url)
        .then((blob) => {
          if (wanted.has(url)) ready.set(url, createUrl(blob))
        })
        .catch(() => {
          failed.add(url)
        })
        .finally(() => {
          running.delete(url)
          publish()
          pump()
        })
    }
  }

  return {
    /** Sets the pictures in use. Thumbnails of other pictures are revoked. */
    setSources(sources: Iterable<string>) {
      wanted = new Set(sources)
      for (const [source, url] of ready) {
        if (!wanted.has(source)) {
          revokeUrl(url)
          ready.delete(source)
        }
      }
      for (const source of failed) {
        if (!wanted.has(source)) failed.delete(source)
      }
      publish()
      pump()
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getSnapshot: () => snapshot,
  }
}
