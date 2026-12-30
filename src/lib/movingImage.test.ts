import { describe, expect, it } from 'vitest'
import { IMAGE_ACCEPT, imageMotion } from './movingImage.ts'

function ascii(value: string): number[] {
  return Array.from(value, (letter) => letter.charCodeAt(0))
}

function blob(bytes: number[], type = ''): Blob {
  return new Blob([new Uint8Array(bytes)], { type })
}

const gifHead = [...ascii('GIF89a'), 1, 0, 1, 0, 0x80, 0, 0, 0, 0, 0, 255, 255, 255]
const gifControl = [0x21, 0xf9, 4, 0, 10, 0, 0, 0]
// The picture data holds 0x2c, which must not count as a second frame.
const gifFrame = [0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x2c, 0x2c, 0]

function gif(frames: number): Blob {
  const body = Array.from({ length: frames }, () => [...gifControl, ...gifFrame]).flat()
  return blob([...gifHead, ...body, 0x3b], 'image/gif')
}

function pngChunk(name: string, size: number): number[] {
  return [0, 0, 0, size, ...ascii(name), ...Array<number>(size + 4).fill(0)]
}

const pngHead = [0x89, ...ascii('PNG\r\n'), 0x1a, 0x0a, ...pngChunk('IHDR', 13)]

function webp(flags: number): Blob {
  return blob([...ascii('RIFF'), 0, 0, 0, 0, ...ascii('WEBPVP8X'), 10, 0, 0, 0, flags, 0, 0, 0])
}

function mediaBox(...brands: string[]): Blob {
  const [major, ...others] = brands
  const body = [...ascii(`ftyp${major}`), 0, 0, 0, 0, ...others.flatMap(ascii)]
  return blob([0, 0, 0, body.length + 4, ...body])
}

describe('imageMotion', () => {
  it('counts the frames of a GIF', async () => {
    expect(await imageMotion(gif(1))).toBe('still')
    expect(await imageMotion(gif(2))).toBe('animated')
  })

  it('finds animated PNG and WebP files', async () => {
    expect(await imageMotion(blob([...pngHead, ...pngChunk('IDAT', 4)]))).toBe('still')
    expect(
      await imageMotion(blob([...pngHead, ...pngChunk('acTL', 8), ...pngChunk('IDAT', 4)])),
    ).toBe('animated')
    expect(await imageMotion(webp(0x10))).toBe('still')
    expect(await imageMotion(webp(0x12))).toBe('animated')
  })

  it('tells pictures and videos in the same file family apart', async () => {
    expect(await imageMotion(mediaBox('avif', 'mif1', 'miaf'))).toBe('still')
    expect(await imageMotion(mediaBox('heic', 'mif1'))).toBe('still')
    expect(await imageMotion(mediaBox('avis', 'avif', 'msf1'))).toBe('animated')
    expect(await imageMotion(mediaBox('isom', 'iso2', 'mp41'))).toBe('video')
    expect(await imageMotion(mediaBox('qt  '))).toBe('video')
  })

  it('finds videos by type and by content', async () => {
    expect(await imageMotion(blob([1, 2, 3], 'video/3gpp'))).toBe('video')
    expect(await imageMotion(blob([0x1a, 0x45, 0xdf, 0xa3], 'image/png'))).toBe('video')
    expect(await imageMotion(blob([...ascii('RIFF'), 0, 0, 0, 0, ...ascii('AVI ')]))).toBe('video')
  })

  it('finds movement in an SVG', async () => {
    const svg = (body: string) =>
      new Blob([`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`], {
        type: 'image/svg+xml',
      })
    expect(await imageMotion(svg('<rect/><title>settings</title>'))).toBe('still')
    expect(await imageMotion(svg('<rect><animate attributeName="x"/></rect>'))).toBe('animated')
    expect(await imageMotion(svg('<style>@keyframes a{}</style>'))).toBe('animated')
  })

  it('accepts a photo and an empty file as still', async () => {
    expect(await imageMotion(blob([0xff, 0xd8, 0xff, 0xe0], 'image/jpeg'))).toBe('still')
    expect(await imageMotion(blob([]))).toBe('still')
  })

  it('does not offer GIF or video files in the picker', () => {
    expect(IMAGE_ACCEPT).not.toMatch(/gif|video|\*/)
  })
})
