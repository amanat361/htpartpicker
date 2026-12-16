import { ALL_GUIDE_SLUGS, getGuide, GUIDE_TOPICS } from '@/content/guides'
import { GuideCard, MessageCard } from '@/components/og/cards'
import { OG_CACHE, OG_SIZE, ogResponse } from '@/components/og/og'

export const alt = 'A home theater guide on HT Part Picker'
export const size = OG_SIZE
export const contentType = 'image/jpeg' // ogResponse re-encodes to JPEG

/** Guides are static content, so every card is prerendered at build. */
export function generateStaticParams() {
  return ALL_GUIDE_SLUGS.map((slug) => ({ slug }))
}

/** /guides/[slug]: topic, title, the one-line description and reading time. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const guide = getGuide(slug)
  if (!guide) return ogResponse(<MessageCard title="Home theater guides" subtitle="Layouts, placement, receivers, screens and HDMI." />, OG_CACHE.fallback)
  const topic = GUIDE_TOPICS.find((t) => t.id === guide.topic)?.title ?? 'Guide'
  return ogResponse(
    <GuideCard title={guide.title} description={guide.description} topic={topic} minutes={guide.minutes || null} />,
    OG_CACHE.catalog
  )
}
