import { MessageCard } from '@/components/og/cards'
import { OG_CACHE, OG_SIZE, ogResponse } from '@/components/og/og'

export const alt = 'Room planner: place your screen, seats and speakers, and see the room in 3D.'
export const size = OG_SIZE
export const contentType = 'image/jpeg' // ogResponse re-encodes to JPEG

export default function Image() {
  return ogResponse(<MessageCard title="Room planner" subtitle="Place your screen, seats and speakers, and see the room in 3D." />, OG_CACHE.catalog)
}
