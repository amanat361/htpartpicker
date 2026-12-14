/**
 * Server data for /product/[slug]. Catalog rows change when prices are re-checked (a few times a
 * day at most), so the page reads them through `use cache` and its static parts can be prerendered
 * and served from the cache. Tag `products` (or `product:<slug>`) to revalidate after a catalog
 * write.
 */
import { fetchQuery } from 'convex/nextjs'
import { cacheLife, cacheTag } from 'next/cache'
import { api } from '@/convex/_generated/api'
import { similarProducts } from '@/components/product/similar'
import type { FullProduct, LeanProduct } from '@/components/product/types'

export type ProductPageData = {
  product: FullProduct
  /** Visible members of the product's family, smallest first; empty without a family. */
  family: LeanProduct[]
  similar: LeanProduct[]
}

/** The product by slug (null when missing or hidden). Cached, shared by metadata and the page. */
export async function getProduct(slug: string): Promise<FullProduct | null> {
  'use cache'
  cacheLife('hours')
  cacheTag('products', `product:${slug}`)
  return await fetchQuery(api.products.getBySlug, { slug })
}

/** Everything the page renders, or null for an unknown slug. */
export async function getProductPage(slug: string): Promise<ProductPageData | null> {
  'use cache'
  cacheLife('hours')
  cacheTag('products', `product:${slug}`)
  const product = await fetchQuery(api.products.getBySlug, { slug })
  if (product === null) return null
  const [family, category] = await Promise.all([
    product.family === null ? Promise.resolve([]) : fetchQuery(api.products.getFamily, { family: product.family }),
    fetchQuery(api.products.listByCategory, { category: product.category }),
  ])
  return {
    product,
    family,
    similar: similarProducts(product, category, 5),
  }
}
