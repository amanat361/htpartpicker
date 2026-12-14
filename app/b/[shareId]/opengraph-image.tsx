import { fetchQuery } from 'convex/nextjs'
import { cacheLife, cacheTag } from 'next/cache'
import { ImageResponse } from 'next/og'
import { joinLines, layoutDescription, layoutLabel, SOUNDBAR_LAYOUT, totalsOf, type BuildLine } from '@/components/build/model'
import { clip, OG, OG_FONTS, OG_SIZE, OgFrame, PartTile, photoDataUri } from '@/components/og/og'
import { api } from '@/convex/_generated/api'
import { SLOT_KEYS } from '@/lib/catalog/types'
import { formatPrice } from '@/lib/ui/format'

export const alt = 'A home theater build on HT Part Picker'
export const size = OG_SIZE
export const contentType = 'image/png'

const TILE = 196
const TILE_ORDER: readonly string[] = ['display', 'screen', 'soundbar', 'receiver', 'front', 'subwoofer', 'center']

type Card = { title: string; layout: string; total: number; unpriced: number; parts: number; tiles: BuildLine[] }

/** What the card shows, for builds the link opens without signing in (public and unlisted). */
async function buildCard(shareId: string): Promise<Card | null> {
  'use cache'
  cacheLife('hours')
  cacheTag(`build:${shareId}`)
  try {
    const view = await fetchQuery(api.builds.getByShareId, { shareId })
    if (view === null || view.build.visibility === 'private') return null
    const lines = joinLines(view.build, view.products)
    const totals = totalsOf(lines)
    // The four parts that say the most about a build, one per slot: display first, then the
    // speakers and sub ahead of the rest.
    const order = (l: BuildLine) => {
      const i = TILE_ORDER.indexOf(l.slot)
      return i === -1 ? TILE_ORDER.length + SLOT_KEYS.indexOf(l.slot) : i
    }
    const seen = new Set<string>()
    const tiles = [...lines]
      .sort((a, b) => order(a) - order(b))
      .filter((l) => !seen.has(l.slot) && seen.add(l.slot))
      .slice(0, 4)
    return {
      title: view.build.title?.trim() || view.build.name,
      layout: view.build.layout,
      total: totals.total,
      unpriced: totals.unpriced,
      parts: totals.parts,
      tiles,
    }
  } catch {
    return null
  }
}

/** /b/[shareId]: build title, layout, total and part count, with up to four of its parts. */
export default async function Image({ params }: { params: Promise<{ shareId: string }> }) {
  const { shareId } = await params
  const card = await buildCard(shareId)
  const fonts = { ...size, fonts: OG_FONTS }

  if (card === null) {
    return new ImageResponse(
      (
        <OgFrame>
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <div style={{ display: 'flex', fontSize: 64, fontWeight: 600, letterSpacing: -2 }}>A home theater build</div>
            <div style={{ display: 'flex', marginTop: 20, fontSize: 30, color: OG.muted }}>
              See the parts, the total and what works together.
            </div>
          </div>
        </OgFrame>
      ),
      fonts
    )
  }

  const photos = await Promise.all(card.tiles.map((l) => photoDataUri(l.product.imageUrl, TILE)))
  // The soundbar label says it all; layouts get their speaker breakdown.
  const description = card.layout === SOUNDBAR_LAYOUT ? '' : layoutDescription(card.layout)
  const total = card.total > 0 ? formatPrice(card.total, 'whole') : null
  const partsLabel = `${card.parts} ${card.parts === 1 ? 'part' : 'parts'}`

  return new ImageResponse(
    (
      <OgFrame>
        <div style={{ display: 'flex', flex: 1, alignItems: 'center', gap: 56 }}>
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
            <div
              style={{
                display: 'flex',
                fontSize: card.title.length > 32 ? 52 : 62,
                fontWeight: 600,
                lineHeight: 1.06,
                letterSpacing: -1.8,
                color: OG.fg,
              }}
            >
              {clip(card.title, 64)}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 22, fontSize: 28, color: OG.muted }}>
              <div
                style={{
                  display: 'flex',
                  padding: '4px 14px',
                  borderRadius: 10,
                  backgroundColor: OG.raised,
                  border: `1px solid ${OG.border}`,
                  fontFamily: 'Geist Mono',
                  fontSize: 24,
                  color: OG.fg,
                }}
              >
                {layoutLabel(card.layout)}
              </div>
              {description && <div style={{ display: 'flex' }}>{description}</div>}
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 18, marginTop: 40 }}>
              {total && (
                <div style={{ display: 'flex', fontSize: 64, fontWeight: 600, letterSpacing: -1.6, color: OG.accent }}>{total}</div>
              )}
              <div style={{ display: 'flex', fontSize: 28, color: OG.muted }}>
                {card.unpriced > 0 && total ? `${partsLabel}, ${card.unpriced} unpriced` : partsLabel}
              </div>
            </div>
          </div>
          {card.tiles.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', width: TILE * 2 + 16, gap: 16 }}>
              {card.tiles.map((l, i) => (
                <PartTile
                  key={l.product._id}
                  photo={photos[i] ?? null}
                  category={l.product.category}
                  specs={l.product.specs}
                  size={TILE}
                  padding={22}
                  radius={20}
                />
              ))}
            </div>
          )}
        </div>
      </OgFrame>
    ),
    fonts
  )
}
