/**
 * The catalog as cached JSON: /api/catalog/tv, /api/catalog/speaker, ... and /api/catalog/all for
 * the budget builder. The browser filters, sorts and checks compatibility on these rows, so they
 * are served from the CDN instead of a live database subscription per visitor.
 */
import { fetchQuery } from 'convex/nextjs'
import { cacheLife, cacheTag } from 'next/cache'
import { getCategoryRows, withoutStoreUrl } from '@/app/products/data'
import { api } from '@/convex/_generated/api'
import { isCategory } from '@/lib/catalog'

async function getAllRows() {
  'use cache'
  cacheLife('hours')
  cacheTag('products')
  // Only parts with a price can go in a suggested build; owned gear can be anything.
  const rows = await fetchQuery(api.guided.catalog, {})
  return rows.map(withoutStoreUrl)
}

export async function GET(_req: Request, { params }: RouteContext<'/api/catalog/[key]'>) {
  const { key } = await params
  if (key !== 'all' && !isCategory(key)) return Response.json({ error: 'Unknown category' }, { status: 404 })
  const rows = key === 'all' ? await getAllRows() : await getCategoryRows(key)
  return Response.json(rows, {
    headers: { 'Cache-Control': 'public, max-age=60, s-maxage=600, stale-while-revalidate=86400' },
  })
}
