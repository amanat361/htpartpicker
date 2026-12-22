/**
 * Server data for the homepage: the precomputed starter builds (data/landing.json, written by
 * scripts/build-landing.ts) joined with today's catalog prices, and three builds to copy.
 */
import { fetchQuery } from 'convex/nextjs'
import { cacheLife, cacheTag } from 'next/cache'
import { api } from '@/convex/_generated/api'
import landing from '@/data/landing.json'
import scene from '@/data/landing-scene.json'
import { lineCost } from '@/lib/build'
import { SLOTS, type Slot } from '@/lib/catalog/types'

/** Where a part sits in the rendered room: left, top, right, bottom as fractions of the picture. */
export type Spot = [number, number, number, number]

export type StarterLine = { slot: Slot; label: string; id: string; slug: string; name: string; qty: number; note: string | null; cost: number }

export type Starter = {
  budget: number
  display: 'tv' | 'projector'
  layout: string
  total: number
  lines: StarterLine[]
  /** The rendered room, public/landing/scene/<scene>-day.webp and -night.webp. */
  scene: string
  spots: Partial<Record<Slot, Spot[]>>
}

const scenes = scene as unknown as Record<string, Starter['spots']>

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
      const key = `${plan.display}-${plan.budget}`
      if (!scenes[key]) return []
      return [
        {
          budget: plan.budget,
          display: plan.display as Starter['display'],
          layout: plan.layout,
          total: lines.reduce((sum, l) => sum + l.cost, 0),
          lines,
          scene: key,
          spots: scenes[key],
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
