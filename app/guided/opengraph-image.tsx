import { MessageCard } from '@/components/og/cards'
import { OG_CACHE, OG_SIZE, ogResponse } from '@/components/og/og'

export const alt = 'Guided build: answer a few questions and get a full parts list for your room and budget.'
export const size = OG_SIZE
export const contentType = 'image/jpeg' // ogResponse re-encodes to JPEG

export default function Image() {
  return ogResponse(<MessageCard title="Guided build" subtitle="Answer a few questions and get a full parts list for your room and budget." />, OG_CACHE.catalog)
}
