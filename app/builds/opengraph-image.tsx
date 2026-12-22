import { MessageCard } from '@/components/og/cards'
import { OG_CACHE, OG_SIZE, ogResponse } from '@/components/og/og'

export const alt = 'Community builds: real parts lists to look through and copy.'
export const size = OG_SIZE
export const contentType = 'image/jpeg' // ogResponse re-encodes to JPEG

export default function Image() {
  return ogResponse(<MessageCard title="Community builds" subtitle="Real parts lists to look through and copy." />, OG_CACHE.catalog)
}
