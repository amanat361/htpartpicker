import { TIERS, type Tier } from '@/lib/catalog/types'

type Row = {
  _id: string
  slug: string
  category: string
  family: string | null
  tier: Tier
  bestPrice: number | null
  specs: Record<string, unknown>
}

/** The spec that sizes a product within its category, when there is one. */
const SIZE_KEY: Record<string, string | undefined> = {
  tv: 'sizeIn',
  screen: 'diagonalIn',
  subwoofer: 'driverIn',
}

/** A hard filter per category: rows that fail it only appear when nothing better is left. */
function sameKind(a: Row, b: Row): boolean {
  switch (a.category) {
    case 'speaker':
      return a.specs.role === b.specs.role
    case 'projector':
      return a.specs.ust === b.specs.ust
    case 'receiver':
      return a.specs.kind === b.specs.kind
    case 'source':
      return a.specs.kind === b.specs.kind
    default:
      return true
  }
}

function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

/** Lower is closer. */
export function distance(a: Row, b: Row): number {
  let d = 0
  // Price: ratio distance, so $500 vs $600 is as close as $5,000 vs $6,000.
  if (a.bestPrice !== null && b.bestPrice !== null && a.bestPrice > 0 && b.bestPrice > 0) {
    d += Math.abs(Math.log(b.bestPrice / a.bestPrice))
  } else {
    d += 1
  }
  d += Math.abs(TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier)) * 0.35
  const sizeKey = SIZE_KEY[a.category]
  if (sizeKey) {
    const sa = num(a.specs[sizeKey])
    const sb = num(b.specs[sizeKey])
    if (sa !== null && sb !== null) d += Math.abs(sa - sb) / (a.category === 'subwoofer' ? 4 : 20)
  }
  if (!sameKind(a, b)) d += 10
  return d
}

/**
 * Products like `product` from its category: same kind (speaker role, UST or not...), close in
 * price, tier and size. Skips the product's own family (the size switcher covers those) and
 * keeps at most two rows from any one other family so one model line can't fill the list.
 */
export function similarProducts<T extends Row>(product: Row, candidates: readonly T[], limit = 5): T[] {
  const ranked = candidates
    .filter((c) => c._id !== product._id && (product.family === null || c.family !== product.family))
    .map((c) => ({ c, d: distance(product, c) }))
    .sort((x, y) => x.d - y.d || x.c.slug.localeCompare(y.c.slug))

  const out: T[] = []
  const perFamily = new Map<string, number>()
  for (const { c } of ranked) {
    if (out.length >= limit) break
    if (c.family !== null) {
      const n = perFamily.get(c.family) ?? 0
      if (n >= 2) continue
      perFamily.set(c.family, n + 1)
    }
    out.push(c)
  }
  return out
}
