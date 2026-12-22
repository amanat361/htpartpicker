/**
 * Server data for /products and /products/[category]. Catalog rows change when prices are
 * re-checked (a few times a day at most), so reads go through `use cache` and land in the static
 * shell: the HTML lists real products before any client JS runs. Tag `products` to revalidate after
 * a catalog write (the same tag the product pages use).
 */
import { fetchQuery } from 'convex/nextjs'
import { cacheLife, cacheTag } from 'next/cache'
import { api } from '@/convex/_generated/api'
import { groupRows, sortRows } from '@/components/browse/model'
import type { Category } from '@/lib/catalog'

/** Tables link to the product page, not the store, so feeds leave the store link out. */
export function withoutStoreUrl<T extends { bestUrl?: string }>(row: T): Omit<T, 'bestUrl'> {
  const copy = { ...row }
  delete copy.bestUrl
  return copy
}

/** Every visible product in a category, cheapest first: the browse table's first render. */
export async function getCategoryRows(category: Category) {
  'use cache'
  cacheLife('hours')
  cacheTag('products', `category:${category}`)
  const rows = await fetchQuery(api.products.listByCategory, { category })
  return rows.map(withoutStoreUrl)
}

/** Visible products per category key, for the /products index. */
export async function getCategoryCounts(): Promise<Partial<Record<Category, number>>> {
  'use cache'
  cacheLife('hours')
  cacheTag('products')
  const rows = await fetchQuery(api.catalogStats.categoryCounts, {})
  return Object.fromEntries(rows.map((r) => [r.category, r.count]))
}

const FIRST_ROWS = 24

/** The first models of the default list and how many there are, for the page's HTML. */
export async function getFirstRows(category: Category) {
  const models = groupRows(sortRows(await getCategoryRows(category), category, null), category)
  return { rows: models.slice(0, FIRST_ROWS).flatMap((m) => (m.sizes.length > 0 ? m.sizes : [m.lead])), models: models.length }
}
