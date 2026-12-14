import { ImageResponse } from 'next/og'
import { keySpecs } from '@/components/build/model'
import { clip, OG, OG_FONTS, OG_SIZE, OgFrame, PartTile, photoDataUri } from '@/components/og/og'
import { CATEGORY_BY_KEY } from '@/lib/catalog/categories'
import { isCategory } from '@/lib/catalog/types'
import { formatNumber, formatPrice } from '@/lib/ui/format'
import { getProduct } from './data'

export const alt = 'Product specs and best price on HT Part Picker'
export const size = OG_SIZE
export const contentType = 'image/png'

const TILE = 430

/** /product/[slug]: the photo (or product art), brand, name, key specs and the best price. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const p = await getProduct(slug)
  const fonts = { ...size, fonts: OG_FONTS }

  if (p === null) {
    return new ImageResponse(
      (
        <OgFrame>
          <div style={{ display: 'flex', alignItems: 'center', fontSize: 64, fontWeight: 600, letterSpacing: -2 }}>Part not found</div>
        </OgFrame>
      ),
      fonts
    )
  }

  const photo = await photoDataUri(p.imageUrl, TILE)
  const specs = keySpecs(p)
    .slice(0, 3)
    // Letter units get a space ("120 Hz"); symbols attach ('65"', "0.25:1").
    .map((c) => `${typeof c.value === 'number' ? formatNumber(c.value) : c.value}${c.unit ? (/^[a-z]/i.test(c.unit) ? ` ${c.unit}` : c.unit) : ''}`)
  const best = p.prices[0]
  const price = formatPrice(p.bestPrice ?? p.msrp, 'whole')
  const priceNote =
    p.bestPrice !== null && best
      ? best.retailer === 'Manufacturer'
        ? 'Best price from the maker'
        : `Best price at ${best.retailer}`
      : p.msrp !== null
        ? 'MSRP'
        : null
  const category = isCategory(p.category) ? CATEGORY_BY_KEY[p.category].label : null
  const name = p.name.startsWith(`${p.brand} `) ? p.name.slice(p.brand.length + 1) : p.name

  return new ImageResponse(
    (
      <OgFrame footer={category ?? undefined}>
        <div style={{ display: 'flex', flex: 1, alignItems: 'center', gap: 56 }}>
          <PartTile photo={photo} category={p.category} specs={p.specs} size={TILE} padding={40} radius={28} />
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', fontSize: 28, fontWeight: 500, color: OG.muted }}>{p.brand}</div>
            <div
              style={{
                display: 'flex',
                marginTop: 8,
                fontSize: name.length > 38 ? 46 : 56,
                fontWeight: 600,
                lineHeight: 1.08,
                letterSpacing: -1.6,
                color: OG.fg,
              }}
            >
              {clip(name, 70)}
            </div>
            {specs.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 24 }}>
                {specs.map((s) => (
                  <div
                    key={s}
                    style={{
                      display: 'flex',
                      padding: '6px 14px',
                      borderRadius: 10,
                      backgroundColor: OG.raised,
                      border: `1px solid ${OG.border}`,
                      fontFamily: 'Geist Mono',
                      fontSize: 22,
                      color: OG.fg,
                    }}
                  >
                    {s}
                  </div>
                ))}
              </div>
            )}
            {price && (
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, marginTop: 36 }}>
                <div style={{ display: 'flex', fontSize: 60, fontWeight: 600, letterSpacing: -1.5, color: OG.accent }}>{price}</div>
                {priceNote && <div style={{ display: 'flex', fontSize: 24, color: OG.muted }}>{priceNote}</div>}
              </div>
            )}
          </div>
        </div>
      </OgFrame>
    ),
    fonts
  )
}
