import { CategoryCard, MessageCard } from '@/components/og/cards'
import { cachedPhoto, categoryRows } from '@/components/og/cache'
import { categoryCardData, categoryPicks, PHOTO_BOX } from '@/components/og/model'
import { OG_CACHE, OG_SIZE, ogResponse } from '@/components/og/og'
import { CATEGORIES, categoryBySlug } from '@/lib/catalog/categories'

export const alt = 'A part category on HT Part Picker: models, specs and prices compared'
export const size = OG_SIZE
export const contentType = 'image/jpeg' // ogResponse re-encodes to JPEG

/** One image per category, prerendered at build like the category pages. */
export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ category: c.slug }))
}

/** /products/[category]: name, model count, the lowest price and four parts across the range. */
export default async function Image({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params
  const meta = categoryBySlug(category)
  if (!meta) {
    return ogResponse(<MessageCard title="Browse parts" subtitle="Displays, receivers, speakers and subwoofers with full specs and prices." />, OG_CACHE.fallback)
  }
  const rows = await categoryRows(meta.key)
  const picks = categoryPicks(rows ?? [])
  const photos = await Promise.all(picks.map((p) => cachedPhoto(p.imageUrl, PHOTO_BOX.cell.width, PHOTO_BOX.cell.height)))
  return ogResponse(<CategoryCard {...categoryCardData(meta, rows, picks, photos)} />, OG_CACHE.catalog)
}
