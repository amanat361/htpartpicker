/**
 * Server data for the homepage: the precomputed starter builds (data/landing.json, written by
 * scripts/build-landing.ts) joined with today's catalog prices, and three builds to copy.
 */
import { fetchQuery } from 'convex/nextjs'
import { cacheLife, cacheTag } from 'next/cache'
import { api } from '@/convex/_generated/api'
import landing from '@/data/landing.json'
import { lineCost } from '@/lib/build'
import { SLOTS, type Slot } from '@/lib/catalog/types'

/** A photo in the room, with the product's real size in inches so it can be drawn to scale. */
export type StagePhoto = { slug: string; w: number; h: number; wIn: number | null; hIn: number | null }

export type StarterLine = { slot: Slot; label: string; id: string; slug: string; name: string; qty: number; note: string | null; cost: number }

export type Starter = {
  budget: number
  display: 'tv' | 'projector'
  layout: string
  total: number
  lines: StarterLine[]
  /** The TV or the projector screen, in inches. */
  screen: { wIn: number; hIn: number }
  /** Bookshelf fronts stand on stands; towers on the floor. */
  frontOnStand: boolean
  photos: Partial<Record<'receiver' | 'soundbar' | 'front' | 'center' | 'subwoofer', StagePhoto>>
  subs: number
}

const PHOTO_SLOTS = ['receiver', 'soundbar', 'front', 'center', 'subwoofer'] as const
const photos = landing.photos as Record<string, Omit<StagePhoto, 'slug'>>

export async function getStarters(): Promise<Starter[]> {
  'use cache'
  cacheLife('hours')
  cacheTag('products')
  try {
    const slugs = [...new Set(landing.plans.flatMap((p) => p.lines.map((l) => l.slug)))]
    const rows = await fetchQuery(api.products.bySlugs, { slugs })
    const bySlug = new Map(rows.map((r) => [r.slug, r]))
    return landing.plans.flatMap((plan): Starter[] => {
      const lines: StarterLine[] = []
      for (const l of plan.lines) {
        const product = bySlug.get(l.slug)
        const slot = l.slot as Slot
        const cost = product && lineCost({ slot, qty: l.qty, product })
        // A plan with a missing or unpriced part would show a wrong total, so it is left out.
        if (!product || cost == null) return []
        lines.push({
          slot,
          label: SLOTS[slot].label,
          id: product._id,
          slug: l.slug,
          name: product.name,
          qty: l.qty,
          note: l.qty > 1 ? `×${l.qty}` : null,
          cost,
        })
      }
      const surface = bySlug.get((plan.lines.find((l) => l.slot === 'screen') ?? plan.lines.find((l) => l.slot === 'display'))!.slug)!
      const front = plan.lines.find((l) => l.slot === 'front')
      const stage: Starter['photos'] = {}
      for (const slot of PHOTO_SLOTS) {
        const slug = plan.lines.find((l) => l.slot === slot)?.slug
        if (slug && photos[slug]) stage[slot] = { slug, ...photos[slug] }
      }
      return [
        {
          budget: plan.budget,
          display: plan.display as Starter['display'],
          layout: plan.layout,
          total: lines.reduce((sum, l) => sum + l.cost, 0),
          lines,
          screen: { wIn: Number(surface.specs.widthIn ?? 57), hIn: Number(surface.specs.heightIn ?? 33) },
          frontOnStand: front !== undefined && bySlug.get(front.slug)?.specs.role !== 'tower',
          photos: stage,
          subs: plan.lines.find((l) => l.slot === 'subwoofer')?.qty ?? 0,
        },
      ]
    })
  } catch {
    return []
  }
}

/** Three published staff builds at different price points, cheapest first. */
export async function getBuildsToCopy() {
  'use cache'
  cacheLife('hours')
  cacheTag('community')
  try {
    const { page } = await fetchQuery(api.community.listPublic, { paginationOpts: { numItems: 30, cursor: null }, sort: 'top' })
    const staff = page.filter((b) => b.author.isStaff && b.total > 0 && b.total <= 20000).sort((a, b) => a.total - b.total)
    if (staff.length <= 3) return staff
    return [staff[0]!, staff[Math.floor(staff.length / 2)]!, staff.at(-1)!]
  } catch {
    return []
  }
}

export const tiles = landing.tiles as Record<string, { w: number; h: number }>
export const catches = landing.catches as { id: string; severity: 'error' | 'warning' | 'note'; title: string; detail: string }[]
