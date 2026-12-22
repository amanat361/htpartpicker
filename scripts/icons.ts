/**
 * Draws the favicon and app icons from components/shell/mark.ts: `bun scripts/icons.ts`.
 */
import sharp from 'sharp'
import { markTileSvg } from '../components/shell/mark'

const png = (svg: string, size: number) =>
  sharp(Buffer.from(svg), { density: (72 * size) / 32 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer()

const small = markTileSvg({ small: true, radius: 6.5, scale: 0.8 })
const full = markTileSvg()
// iOS and Android cut their own corners; Android may crop to the middle 80%.
const square = markTileSvg({ radius: 0, scale: 0.62 })
const maskable = markTileSvg({ radius: 0, scale: 0.54 })

/** An .ico holding PNGs, which every browser since IE 11 reads. */
function ico(images: { size: number; data: Buffer }[]): Buffer {
  const head = Buffer.alloc(6 + 16 * images.length)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(images.length, 4)
  let offset = head.length
  images.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i
    head.writeUInt8(size, at)
    head.writeUInt8(size, at + 1)
    head.writeUInt16LE(1, at + 4)
    head.writeUInt16LE(32, at + 6)
    head.writeUInt32LE(data.length, at + 8)
    head.writeUInt32LE(offset, at + 12)
    offset += data.length
  })
  return Buffer.concat([head, ...images.map((i) => i.data)])
}

const root = new URL('../', import.meta.url).pathname
const icoImages = await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(size === 48 ? full : small, size) })))

const files: [string, string | Buffer][] = [
  ['app/icon.svg', `${small}\n`],
  ['app/favicon.ico', ico(icoImages)],
  ['app/apple-icon.png', await png(square, 180)],
  ['public/icon-192.png', await png(full, 192)],
  ['public/icon-512.png', await png(full, 512)],
  ['public/icon-maskable-512.png', await png(maskable, 512)],
]
await Promise.all(files.map(([path, data]) => Bun.write(root + path, data)))
console.log('Icons written.')
