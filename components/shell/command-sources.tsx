'use client'

import { useConvex, useQuery } from 'convex/react'
import { BookOpen, Hammer } from 'lucide-react'
import { useCallback } from 'react'
import { useCommandSource, type CommandItem } from '@/components/ui/command-palette'
import { api } from '@/convex/_generated/api'
import { CATEGORY_BY_KEY } from '@/lib/catalog/categories'
import { GUIDE_SLUGS, type GuideSlug } from '@/lib/compat'
import { formatPrice } from '@/lib/ui/format'
import { CATEGORY_ICONS } from './category-icon'

/** Titles for the guides the compatibility issues link to. */
export const GUIDE_TITLES: Record<GuideSlug, string> = {
  'speaker-impedance': 'Speaker impedance and your receiver',
  'receiver-channels': 'How many receiver channels you need',
  'atmos-heights': 'Dolby Atmos height speakers',
  'hdmi-21-and-earc': 'HDMI 2.1 and eARC',
  'projector-throw': 'Projector throw distance',
  'screen-size-and-distance': 'Screen size and seating distance',
  'subwoofer-placement': 'Subwoofer placement',
  'external-amplifiers': 'Adding an external amplifier',
  'matching-speakers': 'Matching speakers across the front',
  'soundbar-vs-receiver': 'Soundbar or receiver',
  'dolby-vision': 'Dolby Vision and HDR10',
  'room-acoustics-basics': 'Room acoustics basics',
}

const GUIDE_ITEMS: CommandItem[] = [
  {
    id: 'guide:start-here',
    label: 'Plan your first home theater',
    group: 'Guides',
    href: '/guides/start-here',
    icon: BookOpen,
    keywords: ['start', 'here', 'beginner', 'first', 'plan'],
  },
  ...GUIDE_SLUGS.map((slug) => ({
    id: `guide:${slug}`,
    label: GUIDE_TITLES[slug],
    group: 'Guides',
    href: `/guides/${slug}`,
    icon: BookOpen,
    keywords: slug.split('-'),
  })),
]

function matches(text: string, q: string): boolean {
  const hay = text.toLowerCase()
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w))
}

/**
 * Feeds the command palette with catalog search, the viewer's builds and guides.
 * Renders nothing; mount it once inside the palette provider and the Convex provider.
 */
export function CommandSources() {
  const convex = useConvex()
  const builds = useQuery(api.builds.listMine)

  const products = useCallback(
    async (q: string): Promise<CommandItem[]> => {
      const rows = await convex.query(api.products.search, { term: q, limit: 8 })
      return rows.map((p) => {
        const cat = CATEGORY_BY_KEY[p.category]
        const price = formatPrice(p.bestPrice ?? p.msrp, 'whole')
        return {
          id: `product:${p._id}`,
          label: p.name,
          group: 'Parts',
          href: `/product/${p.slug}`,
          icon: CATEGORY_ICONS[cat.icon],
          hint: price ?? cat.label,
        }
      })
    },
    [convex]
  )

  const myBuilds = useCallback(
    (q: string): CommandItem[] =>
      (builds ?? [])
        .filter((b) => matches(`${b.name} ${b.layout}`, q))
        .slice(0, 5)
        .map((b) => ({
          id: `build:${b._id}`,
          label: b.name,
          group: 'My builds',
          href: `/build/${b._id}`,
          icon: Hammer,
          hint: `${b.layout === 'soundbar' ? 'Soundbar' : b.layout} · ${b.itemCount} ${b.itemCount === 1 ? 'part' : 'parts'}`,
        })),
    [builds]
  )

  const guides = useCallback((q: string) => GUIDE_ITEMS.filter((g) => matches(`${g.label} ${g.keywords?.join(' ')}`, q)), [])

  useCommandSource(myBuilds)
  useCommandSource(products)
  useCommandSource(guides)
  return null
}
