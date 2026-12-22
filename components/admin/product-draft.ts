/**
 * The admin editor's working copy of a product. Inputs keep strings while typing; `productFromDraft`
 * builds the row the server validates (convex/admin.ts saveProduct) and `validateDraft` runs the
 * same zod schema on the client first, so issues show next to their fields before a round trip.
 */
import { catalogProductSchema } from '@/lib/catalog/schemas'
import type { Finish } from '@/lib/catalog/finish'
import { type Category, type Tier } from '@/lib/catalog/types'
import { draftFromSpecs, plainIssue, specsFromDraft, type SpecDraft } from './spec-fields'

export type PriceDraft = { key: number; retailer: string; price: string; url: string }

export type ProductDraft = {
  category: Category
  slug: string
  brand: string
  model: string
  name: string
  family: string
  releaseYear: string
  msrp: string
  tier: Tier
  summary: string
  highlights: string[]
  productUrl: string
  imageUrl: string
  priceCheckedAt: string
  prices: PriceDraft[]
  specs: SpecDraft
  /** Carried through unedited: finishes come from data/photos (docs/photos-brief.md). */
  finishes?: Finish[]
  hidden: boolean
}

/** A product as convex/admin.ts getProduct returns it (the fields the draft needs). */
export type StoredProduct = {
  category: Category
  slug: string
  brand: string
  model: string
  name: string
  family: string | null
  releaseYear: number | null
  msrp: number | null
  tier: Tier
  summary: string
  highlights: string[]
  productUrl: string | null
  imageUrl: string | null
  priceCheckedAt: string
  prices: { retailer: string; price: number; url: string }[]
  specs: Record<string, unknown>
  finishes?: Finish[]
  hidden: boolean
}

let priceKey = 0
export function newPriceKey(): number {
  priceKey += 1
  return priceKey
}

/** Today as YYYY-MM-DD in the admin's own timezone. */
export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function blankDraft(category: Category): ProductDraft {
  return {
    category,
    slug: '',
    brand: '',
    model: '',
    name: '',
    family: '',
    releaseYear: '',
    msrp: '',
    tier: 'mid',
    summary: '',
    highlights: [],
    productUrl: '',
    imageUrl: '',
    priceCheckedAt: todayIso(),
    prices: [],
    specs: draftFromSpecs(category, null),
    // New products start hidden so a half-checked row never reaches the site.
    hidden: true,
  }
}

export function draftFromProduct(p: StoredProduct): ProductDraft {
  return {
    category: p.category,
    slug: p.slug,
    brand: p.brand,
    model: p.model,
    name: p.name,
    family: p.family ?? '',
    releaseYear: p.releaseYear === null ? '' : String(p.releaseYear),
    msrp: p.msrp === null ? '' : String(p.msrp),
    tier: p.tier,
    summary: p.summary,
    highlights: [...p.highlights],
    productUrl: p.productUrl ?? '',
    imageUrl: p.imageUrl ?? '',
    priceCheckedAt: p.priceCheckedAt,
    prices: p.prices.map((x) => ({ key: newPriceKey(), retailer: x.retailer, price: String(x.price), url: x.url })),
    specs: draftFromSpecs(p.category, p.specs),
    ...(p.finishes ? { finishes: p.finishes } : {}),
    hidden: p.hidden,
  }
}

function numOrNull(s: string): number | null {
  const t = s.trim().replace(/[$,]/g, '')
  return t === '' ? null : Number(t)
}

function strOrNull(s: string): string | null {
  const t = s.trim()
  return t === '' ? null : t
}

/** The row to save, in the shape of convex/schema.ts productFields. */
export function productFromDraft(d: ProductDraft) {
  return {
    slug: d.slug.trim(),
    category: d.category,
    brand: d.brand.trim(),
    model: d.model.trim(),
    name: d.name.trim(),
    family: strOrNull(d.family),
    releaseYear: numOrNull(d.releaseYear),
    msrp: numOrNull(d.msrp),
    prices: d.prices.map((p) => ({
      retailer: p.retailer.trim(),
      price: numOrNull(p.price) ?? Number.NaN,
      url: p.url.trim(),
    })),
    priceCheckedAt: d.priceCheckedAt,
    productUrl: strOrNull(d.productUrl),
    imageUrl: strOrNull(d.imageUrl),
    summary: d.summary.trim(),
    highlights: d.highlights.map((h) => h.trim()).filter((h) => h.length > 0),
    tier: d.tier,
    specs: specsFromDraft(d.category, d.specs),
    ...(d.finishes ? { finishes: d.finishes } : {}),
  }
}

export type Issues = Record<string, string>

/** path -> first plain message ("specs.sizeIn" -> "Must be more than 0."). */
export function issueMap(issues: readonly { path: string; message: string }[]): Issues {
  const out: Issues = {}
  for (const i of issues) {
    if (!(i.path in out)) out[i.path] = plainIssue(i.message)
  }
  return out
}

/** Client-side check with the server's schema. Empty when the draft is valid. */
export function validateDraft(d: ProductDraft): Issues {
  const r = catalogProductSchema.safeParse(productFromDraft(d))
  if (r.success) return {}
  return issueMap(r.error.issues.map((i) => ({ path: i.path.map(String).join('.'), message: i.message })))
}

/** "Sony Bravia 8 II 65" -> "sony-bravia-8-ii-65". */
export function slugify(...parts: string[]): string {
  return parts
    .join(' ')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** Stable comparison for the "unsaved changes" state. */
export function sameDraft(a: ProductDraft, b: ProductDraft): boolean {
  const strip = (d: ProductDraft) => ({ ...d, prices: d.prices.map(({ key: _key, ...rest }) => rest) })
  return JSON.stringify(strip(a)) === JSON.stringify(strip(b))
}
