/**
 * Shared pieces for the next/og social images: the navy and indigo palette as hex (Satori can't
 * read CSS variables), Geist from the geist package, the wordmark, the white product stage and the
 * photo pipeline. The card layouts are in ./cards.tsx; the routes only load data and pick a card.
 *
 * Everything here is pure, so `bun test components/og` and the benchmark render cards without Next.
 * The cached wrappers the routes use live in ./cache.ts.
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import { drawProductArt, type ArtPalette } from '@/components/product-art/product-art'
import { svgDataUri } from '@/components/product-art/svg-string'

export const OG_SIZE = { width: 1200, height: 630 }

/** Navy page, white stage, one indigo accent. Contrast checked against `bg` (all AA at 22px+). */
export const OG = {
  /** Page: deep navy, lifts slightly toward the top right where the glow sits. */
  bg: '#070c22',
  bgLift: '#0c1438',
  line: 'rgba(165, 180, 252, 0.16)',
  chip: 'rgba(255, 255, 255, 0.06)',
  fg: '#ffffff',
  /** 11.9:1 on bg. */
  muted: '#c5cae6',
  /** 6.2:1 on bg. */
  subtle: '#8f96bd',
  /** Indigo for marks and highlights on navy (indigo-300/400). */
  accent: '#a5b4fc',
  accentStrong: '#818cf8',
  indigo: '#6366f1',
  /** The white stage products stand on. */
  stage: '#ffffff',
  stageLine: '#e3e6f3',
  stageInk: '#0b1233',
  stageMuted: '#5a628a',
  stageAccent: '#4338ca',
}

/** Product art drawn for a white stage: navy outlines instead of the app's warm greys. */
export const OG_ART_PALETTE: ArtPalette = {
  line: '#26304f',
  body: '#e6e9f5',
  dark: '#141a33',
  surface: '#fafbff',
  mid: '#a8afcc',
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

/**
 * Cache-Control for a generated image. Crawlers (Slack, iMessage, X, LinkedIn, Facebook) fetch
 * once per share; the CDN answers repeats without running the function. Next's default for
 * request-time images is `max-age=0, must-revalidate`, which renders on every hit.
 */
export const OG_CACHE = {
  /** Catalog images: prices move a few times a day at most. */
  catalog: 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
  /** Build visibility may change at any time. */
  build: 'private, no-store',
  /** Not found and fallbacks: short, so a fixed slug gets its real card soon. */
  fallback: 'public, max-age=60, s-maxage=300',
} as const

/** Every card is served as JPEG: see ogResponse. Routes export this as `contentType`. */
export const OG_CONTENT_TYPE = 'image/jpeg'

/**
 * A card as the response: rendered by next/og to PNG, then re-encoded to JPEG. The navy gradients
 * and product photos make the PNG 150 to 370 KB, past WhatsApp's ~300 KB preview limit and slow
 * on a phone; the JPEG is 45 to 100 KB with text still crisp (4:4:4 chroma, q90) for ~10 ms. (mozjpeg saves another
 * 15% but takes ~80 ms.)
 * If sharp fails the PNG goes out instead, typed as PNG.
 */
export async function ogResponse(card: ReactElement, cache: string): Promise<Response> {
  const png = Buffer.from(await new ImageResponse(card, { ...OG_SIZE, fonts: OG_FONTS }).arrayBuffer())
  const headers = { 'cache-control': cache, 'content-type': OG_CONTENT_TYPE }
  try {
    const { default: sharp } = await import('sharp')
    const jpeg = await sharp(png).jpeg({ quality: 90, optimiseCoding: true, chromaSubsampling: '4:4:4' }).toBuffer()
    return new Response(new Uint8Array(jpeg), { headers })
  } catch {
    return new Response(new Uint8Array(png), { headers: { ...headers, 'content-type': 'image/png' } })
  }
}

/** The mark from components/shell/logo.tsx, on a navy tile with the indigo woofer ring. */
const MARK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none"><rect width="32" height="32" rx="8" fill="#1b2350"/><rect x=".5" y=".5" width="31" height="31" rx="7.5" stroke="#a5b4fc" stroke-opacity=".28"/><g transform="translate(2.5 4)"><rect x="1.75" y="2.75" width="19.5" height="12.5" rx="2.25" stroke="#fff" stroke-width="1.6"/><path d="M8 19.25h7" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".55"/><rect x="16.25" y="8.75" width="10" height="14.5" rx="2.25" fill="#1b2350" stroke="#fff" stroke-width="1.6"/><circle cx="21.25" cy="12.4" r="1.15" fill="#fff"/><circle cx="21.25" cy="18.25" r="2.6" stroke="#818cf8" stroke-width="1.8"/></g></svg>`
export const MARK_URI = `data:image/svg+xml;utf8,${encodeURIComponent(MARK)}`

export function Wordmark({ size = 26, color = OG.fg }: { size?: number; color?: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(size * 0.45) }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- next/og renders plain img */}
      <img src={MARK_URI} width={Math.round(size * 1.4)} height={Math.round(size * 1.4)} alt="" />
      <div style={{ display: 'flex', fontSize: size, fontWeight: 600, color, letterSpacing: -0.3 }}>HT Part Picker</div>
    </div>
  )
}

/** The navy page: one indigo glow from the top right and a faint second one bottom left. */
export function NavyPage({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div
      style={{
        display: 'flex',
        width: '100%',
        height: '100%',
        backgroundColor: OG.bg,
        backgroundImage: [
          'radial-gradient(circle at 92% 0%, rgba(99, 102, 241, 0.42), rgba(99, 102, 241, 0) 48%)',
          'radial-gradient(circle at 0% 100%, rgba(79, 70, 229, 0.16), rgba(79, 70, 229, 0) 42%)',
          `linear-gradient(160deg, ${OG.bgLift} 0%, ${OG.bg} 62%)`,
        ].join(', '),
        fontFamily: 'Geist',
        color: OG.fg,
        ...style,
      }}
    >
      {children}
    </div>
  )
}

/** Small uppercase label above a title. */
export function Eyebrow({ children, color = OG.accent }: { children: ReactNode; color?: string }) {
  return (
    <div style={{ display: 'flex', fontSize: 21, fontWeight: 600, letterSpacing: 2.6, textTransform: 'uppercase', color }}>
      {children}
    </div>
  )
}

/** A spec or layout chip on navy, set in mono. */
export function Chip({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        display: 'flex',
        padding: '7px 15px',
        borderRadius: 10,
        backgroundColor: OG.chip,
        border: `1px solid ${OG.line}`,
        fontFamily: 'Geist Mono',
        fontSize: 22,
        color: OG.fg,
      }}
    >
      {children}
    </div>
  )
}

/** A part photo, or the product art, or the category name, centered in a box on white. */
export function PartImage({
  photo,
  category,
  specs,
  width,
  height,
  fallbackLabel,
}: {
  photo: string | null
  category: string
  specs: unknown
  width: number
  height: number
  fallbackLabel?: string
}) {
  if (photo) {
    // eslint-disable-next-line @next/next/no-img-element -- next/og renders plain img
    return <img src={photo} alt="" style={{ maxWidth: width, maxHeight: height, objectFit: 'contain' }} />
  }
  const art = drawProductArt({
    category,
    specs,
    palette: OG_ART_PALETTE,
    renderBox: { w: width, h: height },
    idPrefix: `og${category.replace(/[^a-z]/gi, '')}${width}`,
  })
  if (art) {
    const props = (art as { props?: { width?: number; height?: number } }).props
    // eslint-disable-next-line @next/next/no-img-element -- next/og renders plain img
    return <img src={svgDataUri(art)} alt="" width={props?.width} height={props?.height} />
  }
  return fallbackLabel ? (
    <div style={{ display: 'flex', fontSize: 28, fontWeight: 600, color: OG.stageMuted }}>{fallbackLabel}</div>
  ) : null
}

/** One cell of a white stage: the part centered, its slot label in the corner. */
export type StageItem = { photo: string | null; category: string; specs: unknown; label?: string }

/**
 * A white stage split into one to four cells with hairlines between them: 1 fills it, 2 sit side
 * by side, 3 is one tall cell and two stacked, 4 is a grid.
 */
export function StageGrid({ items, width, height }: { items: StageItem[]; width: number; height: number }) {
  const shown = items.slice(0, 4)
  const cell = (item: StageItem, w: number, h: number, key: string, border: CSSProperties = {}) => {
    const pad = Math.round(Math.min(w, h) * 0.14)
    return (
      <div
        key={key}
        style={{
          display: 'flex',
          position: 'relative',
          alignItems: 'center',
          justifyContent: 'center',
          width: w,
          height: h,
          ...border,
        }}
      >
        <PartImage photo={item.photo} category={item.category} specs={item.specs} width={w - pad * 2} height={h - pad * 2 - 18} />
        {item.label && (
          <div
            style={{
              display: 'flex',
              position: 'absolute',
              left: 22,
              bottom: 18,
              fontSize: 15,
              fontWeight: 600,
              letterSpacing: 1.6,
              textTransform: 'uppercase',
              color: OG.stageMuted,
            }}
          >
            {item.label}
          </div>
        )}
      </div>
    )
  }
  const line = `1px solid ${OG.stageLine}`
  const halfW = Math.floor(width / 2)
  const halfH = Math.floor(height / 2)
  let body: ReactNode = null
  if (shown.length === 1) body = cell(shown[0], width, height, 'a')
  else if (shown.length === 2)
    body = [cell(shown[0], halfW, height, 'a', { borderRight: line }), cell(shown[1], width - halfW, height, 'b')]
  else if (shown.length >= 3)
    body = [
      // Reading order: 3 is a tall first cell then two stacked; 4 is left to right, top to bottom.
      shown.length === 3 ? (
        cell(shown[0], halfW, height, 'a', { borderRight: line })
      ) : (
        <div key="l" style={{ display: 'flex', flexDirection: 'column', width: halfW, borderRight: line }}>
          {cell(shown[0], halfW, halfH, 'a', { borderBottom: line })}
          {cell(shown[2], halfW, height - halfH, 'c')}
        </div>
      ),
      <div key="r" style={{ display: 'flex', flexDirection: 'column', width: width - halfW }}>
        {cell(shown[1], width - halfW, halfH, 'b', { borderBottom: line })}
        {cell(shown[shown.length === 3 ? 2 : 3], width - halfW, height - halfH, 'd')}
      </div>,
    ]
  return (
    <div
      style={{
        display: 'flex',
        width,
        height,
        // Flat white: photos are flattened onto white, so any tint here would show their edges.
        backgroundColor: OG.stage,
      }}
    >
      {body}
    </div>
  )
}

/**
 * A product photo as a small JPEG data URI for Satori, which can't draw the WebP the catalog
 * stores. Flattened onto white (the stage color, so cut-outs and white-backed shots look the
 * same), trimmed of its empty margin (catalog photos carry ~7% a side) so every product fills its
 * box, and sized to the box it's drawn in: the card is 1200 px wide, so more pixels are thrown
 * away by the rasterizer. Null when the fetch or decode fails; callers draw the art.
 *
 * Two passes because trim is the slow step and scales with pixels: shrinking the 800 px source to
 * just over the box first and trimming that is ~45 ms instead of ~75 ms.
 */
export async function renderPhoto(
  url: string | null | undefined,
  width: number,
  height: number,
  timeoutMs = 3000
): Promise<string | null> {
  if (!url) return null
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) })
    if (!res.ok) return null
    const input = Buffer.from(await res.arrayBuffer())
    const { default: sharp } = await import('sharp')
    const small = await sharp(input)
      .flatten({ background: '#ffffff' })
      .resize(Math.round(width * 1.1), Math.round(height * 1.1), { fit: 'inside', withoutEnlargement: true })
      .raw()
      .toBuffer({ resolveWithObject: true })
    const encode = (trim: boolean) => {
      const img = sharp(small.data, { raw: small.info })
      if (trim) img.trim({ background: '#ffffff', threshold: 14 })
      return img
        .resize(width, height, { fit: 'inside' })
        .jpeg({ quality: 90, optimiseCoding: true, chromaSubsampling: '4:4:4' })
        .toBuffer()
    }
    // Trim throws when it would remove everything (a blank or one-color image).
    const jpeg = await encode(true).catch(() => encode(false))
    return `data:image/jpeg;base64,${jpeg.toString('base64')}`
  } catch {
    return null
  }
}

/** Shortens text to a max length on a word boundary. */
export function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  return `${t.slice(0, max - 1).replace(/\s+\S*$/, '')}…`
}

/** The first size whose length limit the text fits, else the last size. */
export function fitSize(text: string, steps: readonly (readonly [maxChars: number, size: number])[]): number {
  for (const [max, size] of steps) if (text.length <= max) return size
  return steps[steps.length - 1][1]
}
