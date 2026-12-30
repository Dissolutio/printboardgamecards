export type ImageMotion = 'still' | 'animated' | 'video'

/** Opens as pictures in a file picker. Leaves out GIF and video. */
export const IMAGE_ACCEPT =
  'image/png,image/jpeg,image/webp,image/avif,image/bmp,image/svg+xml,.png,.jpg,.jpeg,.webp,.avif,.bmp,.svg'

const HEADER_LENGTH = 512

function text(bytes: Uint8Array, start: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(start, start + length))
}

function skipGifBlocks(bytes: Uint8Array, start: number): number {
  let position = start
  while (position < bytes.length && bytes[position] !== 0) {
    position += bytes[position] + 1
  }
  return position + 1
}

function gifColorTableSize(flags: number): number {
  return flags & 0x80 ? 3 * 2 ** ((flags & 0x07) + 1) : 0
}

function gifHasFrames(bytes: Uint8Array): boolean {
  let frames = 0
  let position = 13 + gifColorTableSize(bytes[10])
  while (position < bytes.length) {
    const block = bytes[position]
    if (block === 0x21) {
      position = skipGifBlocks(bytes, position + 2)
    } else if (block === 0x2c) {
      frames += 1
      if (frames > 1) return true
      position = skipGifBlocks(
        bytes,
        position + 11 + gifColorTableSize(bytes[position + 9] ?? 0),
      )
    } else {
      return false
    }
  }
  return false
}

function pngHasFrames(bytes: Uint8Array): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let position = 8
  while (position + 8 <= bytes.length) {
    const name = text(bytes, position + 4, 4)
    if (name === 'acTL') return true
    // The frame count always comes before the picture data.
    if (name === 'IDAT') return false
    position += view.getUint32(position) + 12
  }
  return false
}

/** Files in this family are a picture (AVIF, HEIC) or a video (MP4, MOV). */
function mediaBoxMotion(header: Uint8Array): ImageMotion {
  const length = Math.min(
    new DataView(header.buffer, header.byteOffset, 4).getUint32(0),
    header.length,
  )
  const brands: string[] = [text(header, 8, 4)]
  for (let position = 16; position + 4 <= length; position += 4) {
    brands.push(text(header, position, 4))
  }
  if (brands.some((brand) => ['avis', 'msf1', 'hevc', 'hevx'].includes(brand))) {
    return 'animated'
  }
  if (brands.some((brand) => ['avif', 'mif1', 'heic', 'heix'].includes(brand))) {
    return 'still'
  }
  return 'video'
}

function svgMoves(source: string): boolean {
  return /<(?:\w+:)?animate(?:Transform|Motion|Color)?[\s/>]|<(?:\w+:)?set[\s/>]|@(?:-webkit-)?keyframes\s/i.test(
    source,
  )
}

/**
 * Tells whether a file moves. It reads the file itself, because the name and
 * type can be missing or wrong, and WebP, PNG, and AVIF files can also move.
 */
export async function imageMotion(file: Blob): Promise<ImageMotion> {
  if (file.type.toLowerCase().startsWith('video/')) return 'video'
  const header = new Uint8Array(await file.slice(0, HEADER_LENGTH).arrayBuffer())
  const all = async () => new Uint8Array(await file.arrayBuffer())

  if (/^GIF8[79]a$/.test(text(header, 0, 6))) {
    return gifHasFrames(await all()) ? 'animated' : 'still'
  }
  if (text(header, 0, 4) === 'RIFF') {
    const kind = text(header, 8, 4)
    if (kind === 'AVI ') return 'video'
    const moves =
      kind === 'WEBP' && text(header, 12, 4) === 'VP8X' && (header[20] & 0x02) !== 0
    return moves ? 'animated' : 'still'
  }
  if (text(header, 1, 3) === 'PNG') {
    return pngHasFrames(await all()) ? 'animated' : 'still'
  }
  if (text(header, 4, 4) === 'ftyp') return mediaBoxMotion(header)
  // Matroska and WebM.
  if (text(header, 0, 4) === '\x1a\x45\xdf\xa3') return 'video'
  if (file.type.toLowerCase() === 'image/svg+xml') {
    return svgMoves(await file.text()) ? 'animated' : 'still'
  }
  return 'still'
}
