import { MessageCard } from '@/components/og/cards'
import { OG_CACHE, OG_SIZE, ogResponse } from '@/components/og/og'

export const alt = 'Home theater guides: layouts, placement, receivers, screens and HDMI.'
export const size = OG_SIZE
export const contentType = 'image/jpeg' // ogResponse re-encodes to JPEG

export default function Image() {
  return ogResponse(<MessageCard title="Home theater guides" subtitle="Layouts, placement, receivers, screens and HDMI." />, OG_CACHE.catalog)
}
