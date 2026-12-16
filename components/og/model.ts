/**
 * Catalog and build records to card data (./cards.tsx). Pure, so the routes, the tests and the
 * benchmark share one mapping. Photos come in already converted (renderPhoto / cachedPhoto).
 */
import { keySpecs, layoutDescription, layoutLabel, SOUNDBAR_LAYOUT, type BuildLine } from '@/components/build/model'
import type { FullProduct, LeanProduct } from '@/components/product/types'
import { CATEGORY_BY_KEY } from '@/lib/catalog/categories'
import { isCategory, SLOT_KEYS, SLOTS } from '@/lib/catalog/types'
import { formatNumber, formatPrice } from '@/lib/ui/format'
import type { BuildCardData, CategoryCardData, HomeRow, ProductCardData } from './cards'

/** Photo box sizes, so the photo is converted at the size it's drawn. */
export const PHOTO_BOX = {
  product: { width: 440, height: 440 },
  cell: { width: 210, height: 230 },
  row: { width: 76, height: 60 },
} as const

export function productCardData(p: FullProduct, photo: string | null): ProductCardData {
  const chips = keySpecs(p)
    .slice(0, 3)
    // Letter units get a space ("120 Hz"); symbols attach ('65"', "0.25:1").
    .map((c) => `${typeof c.value === 'number' ? formatNumber(c.value) : c.value}${c.unit ? (/^[a-z]/i.test(c.unit) ? ` ${c.unit}` : c.unit) : ''}`)
  const best = p.prices[0]
  const price = formatPrice(p.bestPrice ?? p.msrp, 'whole')
  const priceNote =
    p.bestPrice !== null && best
      ? best.retailer === 'Manufacturer'
        ? 'from the maker'
        : `at ${best.retailer}`
      : p.msrp !== null
        ? 'MSRP'
        : null
  return {
    brand: p.brand,
    name: p.name.startsWith(`${p.brand} `) ? p.name.slice(p.brand.length + 1) : p.name,
    category: p.category,
    categoryLabel: isCategory(p.category) ? CATEGORY_BY_KEY[p.category].label : null,
    specs: p.specs,
    chips,
    price,
    priceNote,
    photo,
  }
}

const TILE_ORDER: readonly string[] = ['display', 'screen', 'soundbar', 'receiver', 'front', 'subwoofer', 'center']

/** The four parts that say the most about a build, one per slot: display first, then sound. */
export function buildTiles(lines: readonly BuildLine[]): BuildLine[] {
  const order = (l: BuildLine) => {
    const i = TILE_ORDER.indexOf(l.slot)
    return i === -1 ? TILE_ORDER.length + SLOT_KEYS.indexOf(l.slot) : i
  }
  const seen = new Set<string>()
  return [...lines]
    .sort((a, b) => order(a) - order(b))
    .filter((l) => !seen.has(l.slot) && seen.add(l.slot))
    .slice(0, 4)
}

export function buildCardData(
  b: { title: string; layout: string; total: number; unpriced: number; parts: number; tiles: BuildLine[] },
  photos: (string | null)[]
): BuildCardData {
  const total = b.total > 0 ? formatPrice(b.total, 'whole') : null
  const parts = `${b.parts} ${b.parts === 1 ? 'part' : 'parts'}`
  return {
    title: b.title,
    layout: layoutLabel(b.layout),
    description: b.layout === SOUNDBAR_LAYOUT ? '' : layoutDescription(b.layout),
    total,
    partsNote: b.unpriced > 0 && total ? `${parts}, ${b.unpriced} unpriced` : parts,
    items: b.tiles.map((l, i) => ({
      photo: photos[i] ?? null,
      category: l.product.category,
      specs: l.product.specs,
      // Slot labels are plural ("Subwoofers"); one part reads singular.
      label: l.qty > 1 ? SLOTS[l.slot]?.label : SLOTS[l.slot]?.label.replace(/s$/, ''),
    })),
  }
}

/** The sample build on the home card: real catalog parts, so the card shows real photos and prices. */
export const HOME_PARTS = [
  { slot: 'Display', slug: 'lg-c6-oled-55', fallback: { name: 'LG C6 OLED 55"', category: 'tv', specs: { sizeIn: 55, panel: 'OLED' } } },
  { slot: 'Receiver', slug: 'denon-avr-s980h', fallback: { name: 'Denon AVR-S980H', category: 'receiver', specs: {} } },
  {
    slot: 'Front L/R',
    slug: 'klipsch-reference-r-600f',
    fallback: { name: 'Klipsch R-600F', category: 'speaker', specs: { role: 'tower', widthIn: 9, heightIn: 40 } },
  },
  {
    slot: 'Subwoofer',
    slug: 'svs-sb-1000-pro',
    fallback: { name: 'SVS SB-1000 Pro', category: 'subwoofer', specs: { driverIn: 12, driverCount: 1, enclosure: 'Sealed' } },
  },
] as const

/** Home rows from the looked-up products (null when the lookup failed), with a total when all are priced. */
export function homeRows(found: (FullProduct | null)[], photos: (string | null)[]): { rows: HomeRow[]; total: string | null } {
  let sum = 0
  let allPriced = true
  const rows = HOME_PARTS.map((part, i): HomeRow => {
    const p = found[i]
    const qty = part.slot === 'Front L/R' ? 2 : 1
    const each = p ? (p.bestPrice ?? p.msrp) : null
    if (each === null) allPriced = false
    else sum += each * qty
    return {
      slot: part.slot,
      // The curated short name: full catalog names wrap in the narrow sheet.
      name: part.fallback.name,
      price: each === null ? null : formatPrice(each * qty, 'whole'),
      item: { photo: photos[i] ?? null, category: p?.category ?? part.fallback.category, specs: p?.specs ?? part.fallback.specs },
    }
  })
  return { rows, total: allPriced ? formatPrice(sum, 'whole') : null }
}

/**
 * Four parts that show a category's range: photographed ones first, spread across the price list
 * (it comes sorted by price) so the card isn't four of the cheapest.
 */
export function categoryPicks(rows: readonly LeanProduct[], n = 4): LeanProduct[] {
  const pool = rows.filter((r) => r.imageUrl)
  const from = pool.length >= n ? pool : rows
  if (from.length <= n) return [...from]
  return Array.from({ length: n }, (_, i) => from[Math.round((i * (from.length - 1)) / (n - 1))])
}

export function categoryCardData(
  meta: { plural: string; description: string },
  rows: readonly LeanProduct[] | null,
  picks: readonly LeanProduct[],
  photos: (string | null)[]
): CategoryCardData {
  const prices = (rows ?? []).map((r) => r.bestPrice ?? r.msrp).filter((x): x is number => x !== null)
  return {
    plural: meta.plural,
    description: meta.description,
    count: rows && rows.length > 0 ? rows.length : null,
    from: prices.length > 0 ? formatPrice(Math.min(...prices), 'whole') : null,
    items: picks.map((p, i) => ({ photo: photos[i] ?? null, category: p.category, specs: p.specs })),
  }
}
