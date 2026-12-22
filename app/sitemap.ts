import type { MetadataRoute } from 'next'
import { fetchQuery } from 'convex/nextjs'
import { cacheLife, cacheTag } from 'next/cache'
import { GUIDES } from '@/content/guides'
import { api } from '@/convex/_generated/api'
import { CATEGORIES } from '@/lib/catalog/categories'
import { SITE_URL } from '@/lib/site'

const STATIC_PATHS = ['/', '/products', '/compare', '/planner', '/guided', '/builds', '/guides', '/about', '/privacy']

/**
 * Products, guides and public builds. Cached for hours and tagged like the catalog, so an admin
 * edit (which revalidates `products`) refreshes it too. If Convex is unreachable the sitemap still
 * lists the static pages, categories and guides.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  'use cache'
  cacheLife('hours')
  cacheTag('products')

  const url = (path: string) => `${SITE_URL}${path === '/' ? '' : path}`
  const out: MetadataRoute.Sitemap = [
    ...STATIC_PATHS.map((p) => ({ url: url(p), changeFrequency: 'weekly' as const, priority: p === '/' ? 1 : 0.8 })),
    ...CATEGORIES.map((c) => ({ url: url(`/products/${c.slug}`), changeFrequency: 'weekly' as const, priority: 0.7 })),
    // Guides carry the date they were last reviewed: the one lastModified we know for sure.
    ...GUIDES.map((g) => ({
      url: url(`/guides/${g.slug}`),
      lastModified: new Date(`${g.updated}T00:00:00Z`),
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
  ]

  try {
    const { products, builds } = await fetchQuery(api.sitemap.entries, {})
    for (const p of products) out.push({ url: url(`/product/${p.slug}`), changeFrequency: 'weekly', priority: 0.5 })
    for (const b of builds)
      out.push({ url: url(`/b/${b.shareId}`), lastModified: new Date(b.updatedAt), changeFrequency: 'weekly', priority: 0.4 })
  } catch {
    // Static entries only.
  }
  return out
}
