'use server'

import { fetchQuery } from 'convex/nextjs'
import { revalidateTag, updateTag } from 'next/cache'
import { api } from '@/convex/_generated/api'
import { SLUG_RE } from '@/lib/catalog/schemas'

/**
 * After an admin edit, expire the cached product pages (app/product/[slug]/data.ts tags each
 * page `product:<slug>` and every catalog read `products`). The edited page expires now so the
 * admin sees the change on their next view; the rest of the catalog refreshes in the background.
 *
 * Server Actions are public endpoints, so the caller passes their Convex access token and the
 * action checks the admin role with it before touching the cache.
 */
export async function revalidateProducts(token: string | null, slugs: string[]): Promise<boolean> {
  if (!token) return false
  const isAdmin = await fetchQuery(api.admin.isAdmin, {}, { token }).catch(() => false)
  if (!isAdmin) return false
  for (const slug of slugs.slice(0, 10)) {
    if (SLUG_RE.test(slug)) updateTag(`product:${slug}`)
  }
  revalidateTag('products', 'max')
  return true
}
