import { MessageCard, ProductCard } from '@/components/og/cards'
import { cachedPhoto } from '@/components/og/cache'
import { PHOTO_BOX, productCardData } from '@/components/og/model'
import { OG_CACHE, OG_SIZE, ogResponse } from '@/components/og/og'
import { getProduct } from './data'

export const alt = 'Product photo, key specs and best price on HT Part Picker'
export const size = OG_SIZE
export const contentType = 'image/jpeg' // ogResponse re-encodes to JPEG

/** /product/[slug]: the part on the white stage, brand, name, key specs and the best price. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const p = await getProduct(slug).catch(() => null)
  if (p === null) {
    return ogResponse(
      <MessageCard title="Part not found" subtitle="Browse displays, receivers, speakers and subwoofers with full specs and prices." />,
      OG_CACHE.fallback
    )
  }
  const photo = await cachedPhoto(p.imageUrl, PHOTO_BOX.product.width, PHOTO_BOX.product.height)
  return ogResponse(<ProductCard {...productCardData(p, photo)} />, OG_CACHE.catalog)
}
