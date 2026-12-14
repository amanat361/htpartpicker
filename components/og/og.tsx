/**
 * Shared pieces for the next/og social images (app/opengraph-image.tsx and the product and build
 * ones): Geist read from the geist package, the theater palette as hex (Satori can't read CSS
 * variables), the frame with the wordmark, and part tiles that show a photo or the product art.
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { ReactNode } from 'react'
import { drawProductArt } from '@/components/product-art/product-art'
import { OG_TILE_PALETTE } from '@/components/product-art/palette'
import { svgDataUri } from '@/components/product-art/svg-string'

export const OG_SIZE = { width: 1200, height: 630 }

/** The dark theme tokens (app/globals.css) as hex. */
export const OG = {
  bg: '#0f0e0c',
  panel: '#171513',
  raised: '#211e1b',
  border: 'rgba(243, 240, 235, 0.09)',
  fg: '#f3f0eb',
  muted: '#b4aea8',
  subtle: '#807b75',
  accent: '#f9b34c',
  accentFg: '#251508',
  tile: OG_TILE_PALETTE.tile,
}

const FONT_DIR = join(process.cwd(), 'node_modules/geist/dist/fonts')

const [regular, medium, semibold, mono] = await Promise.all([
  readFile(join(FONT_DIR, 'geist-sans/Geist-Regular.ttf')),
  readFile(join(FONT_DIR, 'geist-sans/Geist-Medium.ttf')),
  readFile(join(FONT_DIR, 'geist-sans/Geist-SemiBold.ttf')),
  readFile(join(FONT_DIR, 'geist-mono/GeistMono-Medium.ttf')),
])

export const OG_FONTS = [
  { name: 'Geist', data: regular, weight: 400 as const, style: 'normal' as const },
  { name: 'Geist', data: medium, weight: 500 as const, style: 'normal' as const },
  { name: 'Geist', data: semibold, weight: 600 as const, style: 'normal' as const },
  { name: 'Geist Mono', data: mono, weight: 500 as const, style: 'normal' as const },
]

/** app/icon.svg: a display and a speaker with the amber woofer. */
const MARK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none"><rect width="32" height="32" rx="7" fill="#211e1b"/><g transform="translate(2.5 4)"><rect x="1.75" y="2.75" width="19.5" height="12.5" rx="2.25" stroke="#F3EFE9" stroke-width="1.6"/><path d="M8 19.25h7" stroke="#F3EFE9" stroke-width="1.6" stroke-linecap="round" opacity="0.55"/><rect x="16.25" y="8.75" width="10" height="14.5" rx="2.25" fill="#211e1b" stroke="#F3EFE9" stroke-width="1.6"/><circle cx="21.25" cy="12.4" r="1.15" fill="#F3EFE9"/><circle cx="21.25" cy="18.25" r="2.6" stroke="#F2B544" stroke-width="1.6"/></g></svg>`
export const MARK_URI = `data:image/svg+xml;utf8,${encodeURIComponent(MARK)}`

export function Wordmark({ size = 30 }: { size?: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: size * 0.4 }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- next/og renders plain img */}
      <img src={MARK_URI} width={size * 1.25} height={size * 1.25} alt="" />
      <div style={{ display: 'flex', fontSize: size, fontWeight: 600, color: OG.fg, letterSpacing: -0.4 }}>HT Part Picker</div>
    </div>
  )
}

/**
 * The page: theater dark with one warm glow from the top left, like the light from a receiver
 * display, and the wordmark and domain in the footer.
 */
export function OgFrame({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        backgroundColor: OG.bg,
        backgroundImage: `radial-gradient(circle at 12% 0%, rgba(249, 179, 76, 0.16), rgba(249, 179, 76, 0) 52%), radial-gradient(circle at 100% 100%, rgba(249, 179, 76, 0.05), rgba(249, 179, 76, 0) 45%)`,
        fontFamily: 'Geist',
        color: OG.fg,
        padding: '56px 64px 48px',
      }}
    >
      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>{children}</div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderTop: `1px solid ${OG.border}`,
          paddingTop: 28,
          marginTop: 32,
        }}
      >
        <Wordmark size={26} />
        <div style={{ display: 'flex', fontSize: 24, color: OG.subtle }}>{footer ?? 'htpartpicker.com'}</div>
      </div>
    </div>
  )
}

/**
 * A product photo as a PNG data URI: product photos are stored as WebP, which Satori can't draw,
 * so they go through sharp. Null when the fetch or conversion fails; callers draw the art.
 */
export async function photoDataUri(url: string | null | undefined, box: number): Promise<string | null> {
  if (!url) return null
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) })
    if (!res.ok) return null
    const input = Buffer.from(await res.arrayBuffer())
    const { default: sharp } = await import('sharp')
    // Multiplied into the tile color like the app's photo tiles, so white backgrounds disappear.
    const { data, info } = await sharp(input)
      .resize(box * 2, box * 2, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .png()
      .toBuffer({ resolveWithObject: true })
    const png = await sharp({ create: { width: info.width, height: info.height, channels: 3, background: OG.tile } })
      .composite([{ input: data, blend: 'multiply' }])
      .png()
      .toBuffer()
    return `data:image/png;base64,${png.toString('base64')}`
  } catch {
    return null
  }
}

/**
 * A part on the off-white image tile, like the app's photo tiles: the photo when there is one,
 * else the product art, else nothing but the tile.
 */
export function PartTile({
  photo,
  category,
  specs,
  size,
  padding,
  radius = 20,
}: {
  photo: string | null
  category: string
  specs: unknown
  size: number
  padding: number
  radius?: number
}) {
  const inner = size - padding * 2
  const art = photo
    ? null
    : drawProductArt({ category, specs, palette: OG_TILE_PALETTE, renderBox: { w: inner, h: inner }, idPrefix: `og${category}` })
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: OG.tile,
        flexShrink: 0,
      }}
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- next/og renders plain img
        <img src={photo} alt="" style={{ maxWidth: inner, maxHeight: inner, objectFit: 'contain' }} />
      ) : art ? (
        // eslint-disable-next-line @next/next/no-img-element -- next/og renders plain img
        <img src={svgDataUri(art)} alt="" {...artSize(art)} />
      ) : null}
    </div>
  )
}

/** The pixel size drawProductArt gave its svg (it fits renderBox). */
function artSize(node: ReactNode): { width?: number; height?: number } {
  const props = (node as { props?: { width?: number; height?: number } } | null)?.props
  return { width: props?.width, height: props?.height }
}

/** Shortens text to a max length on a word boundary. */
export function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  return `${t.slice(0, max - 1).replace(/\s+\S*$/, '')}…`
}
