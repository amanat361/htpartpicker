import { BuildCard, MessageCard } from '@/components/og/cards'
import { buildSummary, cachedPhoto } from '@/components/og/cache'
import { buildCardData, PHOTO_BOX } from '@/components/og/model'
import { OG_CACHE, OG_SIZE, ogResponse } from '@/components/og/og'

export const alt = 'A home theater build on HT Part Picker'
export const size = OG_SIZE
export const contentType = 'image/jpeg' // ogResponse re-encodes to JPEG

/**
 * /b/[shareId]: title, layout, total and up to four parts. Private and missing builds get the
 * generic card, with nothing from the record (see buildSummary).
 */
export default async function Image({ params }: { params: Promise<{ shareId: string }> }) {
  const { shareId } = await params
  const build = await buildSummary(shareId)
  if (build === null) {
    return ogResponse(
      <MessageCard title="A home theater build" subtitle="See the parts, the total and what works together." />,
      OG_CACHE.build
    )
  }
  const photos = await Promise.all(build.tiles.map((l) => cachedPhoto(l.product.imageUrl, PHOTO_BOX.cell.width, PHOTO_BOX.cell.height)))
  return ogResponse(<BuildCard {...buildCardData(build, photos)} />, OG_CACHE.build)
}
