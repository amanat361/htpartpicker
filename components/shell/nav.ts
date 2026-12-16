import { BookOpen, Ruler, Users, Route, type LucideIcon } from 'lucide-react'
import { CATEGORIES } from '@/lib/catalog/categories'

export type NavLink = { label: string; href: string; icon: LucideIcon; description: string; /** Header label, when the full one is long. */ short?: string }

/** Top-level destinations after "Browse parts". Order is the order in the header. */
export const NAV_LINKS: NavLink[] = [
  { label: 'Room planner', href: '/planner', icon: Ruler, description: 'Size the screen and place speakers for your room.' },
  { label: 'Guided builder', href: '/guided', icon: Route, description: 'Answer a few questions, get a complete build.' },
  { label: 'Community builds', short: 'Builds', href: '/builds', icon: Users, description: 'Real theaters, upvoted and ready to clone.' },
  { label: 'Guides', href: '/guides', icon: BookOpen, description: 'Layouts, power, placement and calibration.' },
]

export function categoryHref(slug: string): string {
  return `/products/${slug}`
}

export { CATEGORIES }
