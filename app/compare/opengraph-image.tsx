import { MessageCard } from '@/components/og/cards'
import { OG_CACHE, OG_SIZE, ogResponse } from '@/components/og/og'

export const alt = 'Compare parts: specs and prices side by side, with the differences marked.'
export const size = OG_SIZE
export const contentType = 'image/jpeg' // ogResponse re-encodes to JPEG

export default function Image() {
  return ogResponse(<MessageCard title="Compare parts" subtitle="Specs and prices side by side, with the differences marked." />, OG_CACHE.catalog)
}
