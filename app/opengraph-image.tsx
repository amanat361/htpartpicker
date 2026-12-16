import { HomeCard } from '@/components/og/cards'
import { cachedPhoto, homeParts } from '@/components/og/cache'
import { homeRows, PHOTO_BOX } from '@/components/og/model'
import { OG_CACHE, OG_SIZE, ogResponse } from '@/components/og/og'

export const alt = 'HT Part Picker: build your home theater like you’d build a PC. A sample part list with a TV, receiver, tower speakers and a subwoofer.'
export const size = OG_SIZE
export const contentType = 'image/jpeg' // ogResponse re-encodes to JPEG

/**
 * The site card: the promise, and a real sample build (photos and prices from the catalog) on a
 * white part list. No params, so it's prerendered at build; without Convex the rows draw the art.
 */
export default async function Image() {
  const found = await homeParts()
  const photos = await Promise.all(found.map((p) => cachedPhoto(p?.imageUrl, PHOTO_BOX.row.width * 2, PHOTO_BOX.row.height * 2)))
  return ogResponse(<HomeCard {...homeRows(found, photos)} />, OG_CACHE.catalog)
}
