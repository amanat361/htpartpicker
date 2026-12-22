/**
 * Shrink a photo in the browser before upload: longest side at most 2400px, re-encoded as WebP
 * (JPEG where the browser can't encode WebP). EXIF orientation is applied by createImageBitmap,
 * and re-encoding drops the rest of the EXIF data (including GPS location).
 */

export const MAX_EDGE = 2400
const QUALITY = 0.85
/** Files bigger than this are refused before decoding (phones shoot ~5-15 MB). */
export const MAX_INPUT_BYTES = 40 * 1024 * 1024

export class PhotoError extends Error {}

/** `square` crops to the middle first, for profile photos. */
export async function resizeImage(file: File, { maxEdge = MAX_EDGE, square = false } = {}): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new PhotoError(`${file.name} isn't an image.`)
  if (file.size > MAX_INPUT_BYTES) throw new PhotoError(`${file.name} is over 40 MB.`)

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new PhotoError(`${file.name} couldn't be read. Try a JPEG or PNG.`)
  }
  const side = Math.min(bitmap.width, bitmap.height)
  const sw = square ? side : bitmap.width
  const sh = square ? side : bitmap.height
  const scale = Math.min(1, maxEdge / Math.max(sw, sh))
  const width = Math.max(1, Math.round(sw * scale))
  const height = Math.max(1, Math.round(sh * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new PhotoError('Your browser couldn’t process the photo.')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, (bitmap.width - sw) / 2, (bitmap.height - sh) / 2, sw, sh, 0, 0, width, height)
  bitmap.close()

  const encode = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, QUALITY))
  const webp = await encode('image/webp')
  // Safari before 17 returns PNG (or null) for WebP; fall back to JPEG.
  const blob = webp && webp.type === 'image/webp' ? webp : await encode('image/jpeg')
  if (!blob) throw new PhotoError('Your browser couldn’t process the photo.')
  return blob
}
