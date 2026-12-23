import { describe, expect, it, vi } from 'vitest'
import { createThumbnailStore, thumbnailSize } from './thumbnailStore.ts'

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('thumbnailSize', () => {
  it('limits the long side and keeps the shape', () => {
    expect(thumbnailSize(750, 1050)).toEqual({ width: 143, height: 200 })
    expect(thumbnailSize(100, 50)).toEqual({ width: 100, height: 50 })
  })
})

describe('createThumbnailStore', () => {
  it('limits work, caches by picture, and revokes unused thumbnails', async () => {
    const waiting: Array<() => void> = []
    const render = vi.fn(
      () => new Promise<Blob>((resolve) => waiting.push(() => resolve(new Blob()))),
    )
    const revokeUrl = vi.fn()
    let made = 0
    const store = createThumbnailStore({
      render,
      createUrl: () => `thumb-${++made}`,
      revokeUrl,
      concurrency: 2,
    })

    store.setSources(['a', 'b', 'c', 'a'])
    expect(render).toHaveBeenCalledTimes(2)
    expect(store.getSnapshot().pending).toBe(true)

    while (waiting.length > 0) {
      waiting.shift()!()
      await settle()
    }
    expect(render).toHaveBeenCalledTimes(3)
    expect(store.getSnapshot().pending).toBe(false)
    expect(store.getSnapshot().urls.get('a')).toBe('thumb-1')

    store.setSources(['a'])
    expect(render).toHaveBeenCalledTimes(3)
    expect(revokeUrl.mock.calls.map(([url]) => url)).toEqual(['thumb-2', 'thumb-3'])
  })

  it('keeps the plain color when a picture cannot be read', async () => {
    const store = createThumbnailStore({ render: () => Promise.reject(new Error('bad')) })

    store.setSources(['a'])
    await settle()

    expect(store.getSnapshot()).toEqual({ urls: new Map(), pending: false })
  })
})
