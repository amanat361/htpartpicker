import { BookOpen, Ruler, Users, Route, type LucideIcon } from 'lucide-react'
import { CATEGORIES } from '@/lib/catalog/categories'

export type NavLink = { label: string; href: string; icon: LucideIcon; description: string; }

/** Everything outside the catalog. The header shows HEADER_LINKS; the rest live in the footer and search. */
export const NAV_LINKS: NavLink[] = [
  { label: 'Builds', href: '/builds', icon: Users, description: 'Finished systems to copy.' },
  { label: 'Guides', href: '/guides', icon: BookOpen, description: 'Layouts, power, placement and calibration.' },
  { label: 'Build for my budget', href: '/guided', icon: Route, description: 'Set a budget and room, get a complete build.' },
  { label: 'Room planner', href: '/planner', icon: Ruler, description: 'Size the screen and place speakers for your room.' },
]

export const HEADER_LINKS = NAV_LINKS.slice(0, 2)

export function categoryHref(slug: string): string {
  return `/products/${slug}`
}

export { CATEGORIES }
