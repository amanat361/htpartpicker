/**
 * Cached loaders for the social image routes. Only the routes import this file: `cacheLife` only
 * works inside Next, so the pure pieces (./og.tsx, ./cards.tsx, ./model.ts) stay free of it.
 *
 * Two layers keep a share fast after the first one: these `use cache` entries (data and the
 * converted photos, so a re-render skips Convex, the image fetch and sharp) and the CDN, through
 * the Cache-Control the routes send (OG_CACHE).
 */
import { fetchQuery } from 'convex/nextjs'
import { cacheLife, cacheTag } from 'next/cache'
import { joinLines, totalsOf, type BuildLine } from '@/components/build/model'
import type { FullProduct, LeanProduct } from '@/components/product/types'
import { api } from '@/convex/_generated/api'
import type { Category } from '@/lib/catalog/types'
import { renderPhoto } from './og'
import { HOME_PARTS, rankParts } from './model'

/**
 * A catalog photo as a JPEG data URI sized for its box, cached for days: catalog photos are
 * immutable storage URLs. A failed fetch is cached for minutes only, so a blip doesn't stick.
 */
export async function cachedPhoto(url: string | null | undefined, width: number, height: number): Promise<string | null> {
  'use cache'
  const photo = await renderPhoto(url, width, height)
  if (photo === null) cacheLife('minutes')
  else cacheLife('days')
  return photo
}

/** The four sample parts on the home card. Nulls when Convex is unreachable (the card draws art). */
export async function homeParts(): Promise<(FullProduct | null)[]> {
  'use cache'
  cacheLife('hours')
  cacheTag('products')
  return Promise.all(HOME_PARTS.map((p) => fetchQuery(api.products.getBySlug, { slug: p.slug }).catch(() => null)))
}

/** Every visible product in a category, sorted by price. Null when Convex is unreachable. */
export async function categoryRows(category: Category): Promise<LeanProduct[] | null> {
  'use cache'
  cacheLife('hours')
  cacheTag('products')
  try {
    return await fetchQuery(api.products.listByCategory, { category })
  } catch {
    return null
  }
}

export type BuildSummary = { title: string; layout: string; total: number; unpriced: number; parts: number; ranked: BuildLine[] }

/**
 * What the build card shows, for builds the link opens without signing in (public and unlisted).
 * Private builds and misses are null, and so draw the generic card. getByShareId already refuses
 * private builds to a signed-out caller. Recheck visibility on every request.
 */
export async function buildSummary(shareId: string): Promise<BuildSummary | null> {
  // Always recheck visibility. Only the individual catalog photos can be cached.
  try {
    const view = await fetchQuery(api.builds.getByShareId, { shareId })
    if (view === null || view.build.visibility === 'private') return null
    const lines = joinLines(view.build, view.products)
    const totals = totalsOf(lines)
    return {
      title: view.build.title?.trim() || view.build.name,
      layout: view.build.layout,
      total: totals.total,
      unpriced: totals.unpriced,
      parts: totals.parts,
      ranked: rankParts(lines),
    }
  } catch {
    return null
  }
}
