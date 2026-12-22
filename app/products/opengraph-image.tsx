import { MessageCard } from '@/components/og/cards'
import { OG_CACHE, OG_SIZE, ogResponse } from '@/components/og/og'

export const alt = 'Home theater parts: browse TVs, receivers, speakers and more by specs and price.'
export const size = OG_SIZE
export const contentType = 'image/jpeg' // ogResponse re-encodes to JPEG

export default function Image() {
  return ogResponse(<MessageCard title="Home theater parts" subtitle="Browse TVs, receivers, speakers and more by specs and price." />, OG_CACHE.catalog)
}
