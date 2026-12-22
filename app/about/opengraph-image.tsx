import { MessageCard } from '@/components/og/cards'
import { OG_CACHE, OG_SIZE, ogResponse } from '@/components/og/og'

export const alt = 'About HT Part Picker: how the site works and where the specs and prices come from.'
export const size = OG_SIZE
export const contentType = 'image/jpeg' // ogResponse re-encodes to JPEG

export default function Image() {
  return ogResponse(<MessageCard title="About HT Part Picker" subtitle="How the site works and where the specs and prices come from." />, OG_CACHE.catalog)
}
