import type { FunctionReturnType } from 'convex/server'
import type { api } from '@/convex/_generated/api'
import type { Slot } from '@/lib/catalog/types'
import type { AddToBuildButton } from '@/components/build/add-to-build'
import type { checkCandidate } from '@/lib/compat'

/** The full product row `products.getBySlug` returns (prices sorted low to high). */
export type FullProduct = NonNullable<FunctionReturnType<typeof api.products.getBySlug>>

/** The lean row tables, family and similar lists use. */
export type LeanProduct = FunctionReturnType<typeof api.products.listByCategory>[number]

/**
 * What the product page hands to client components: every lean field plus the page-only
 * fields, so it satisfies whichever product shape the compat engine and the add-to-build
 * control read (both type it as "the app's product row").
 */
export type PageProduct = LeanProduct & {
  _creationTime: number
  summary: string
  highlights: string[]
  prices: FullProduct['prices']
  priceCheckedAt: string
  productUrl: string | null
}

/** The product type the compat engine takes (contract owned by lib/compat). */
export type CompatProduct = Parameters<typeof checkCandidate>[1]
/** The product type the add-to-build control takes (contract owned by components/build). */
export type AddableProduct = Parameters<typeof AddToBuildButton>[0]['product']

export function toPageProduct(p: FullProduct): PageProduct {
  const best = p.prices[0]
  return {
    _id: p._id,
    _creationTime: p._creationTime,
    slug: p.slug,
    category: p.category,
    brand: p.brand,
    model: p.model,
    name: p.name,
    family: p.family,
    releaseYear: p.releaseYear,
    tier: p.tier,
    msrp: p.msrp,
    bestPrice: p.bestPrice,
    bestRetailer: best ? best.retailer : null,
    priceCount: p.prices.length,
    imageUrl: p.imageUrl,
    ...(p.finishes ? { finishes: p.finishes } : {}),
    specs: p.specs,
    hidden: p.hidden,
    summary: p.summary,
    highlights: p.highlights,
    prices: p.prices,
    priceCheckedAt: p.priceCheckedAt,
    productUrl: p.productUrl,
  }
}

/**
 * The page product as the compat engine's / add-to-build control's product type. PageProduct
 * carries every field of both the lean row and the full row, so this is a widening cast at a
 * contract seam owned by other modules, not a reshape.
 */
export function asCompatProduct(p: PageProduct): CompatProduct {
  return p as unknown as CompatProduct
}
export function asAddableProduct(p: PageProduct): AddableProduct {
  return p as unknown as AddableProduct
}

export type SlotChoice = { slot: Slot; label: string }

/** Speaker role, when the product is a speaker. */
export function speakerRoleOf(p: { category: string; specs: Record<string, unknown> }): string | null {
  if (p.category !== 'speaker') return null
  const role = p.specs.role
  return typeof role === 'string' ? role : null
}

/** "pair" or "single" for speakers, else null. */
export function soldAsOf(p: { category: string; specs: Record<string, unknown> }): 'pair' | 'single' | null {
  if (p.category !== 'speaker') return null
  const s = p.specs.soldAs
  return s === 'pair' || s === 'single' ? s : null
}
