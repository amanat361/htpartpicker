import { describe, expect, test } from 'bun:test'
import type { Id } from '@/convex/_generated/dataModel'
import type { BuildLine, LeanProduct } from './model'
import { nextParts } from './next-part-model'

let n = 0
function product(category: LeanProduct['category'], specs: Record<string, unknown> = {}): LeanProduct {
  n++
  return {
    _id: `p${n}` as Id<'products'>,
    slug: `p-${n}`,
    category,
    brand: 'Brand',
    model: `M${n}`,
    name: `Product ${n}`,
    family: null,
    releaseYear: 2025,
    tier: 'mid',
    msrp: 120,
    bestPrice: 100,
    bestRetailer: 'Amazon',
    priceCount: 1,
    imageUrl: null,
    specs,
    hidden: false,
  }
}
const line = (slot: BuildLine['slot'], p: LeanProduct, qty = 1): BuildLine => ({ slot, qty, product: p })

describe('nextParts', () => {
  test('empty 5.1 build suggests a display first, with the projector as an alternative', () => {
    const r = nextParts('5.1', [])
    expect(r.missing.map((m) => m.slot)).toEqual(['display', 'receiver', 'front', 'center', 'surround', 'subwoofer', 'source'])
    const display = r.missing[0]!
    expect(display.label).toBe('Choose a TV')
    expect(display.href).toMatch(/^\/products\/[a-z-]+\?slot=display$/)
    expect(display.alternatives.map((a) => a.label)).toEqual(['Choose a projector'])
    expect(r.complete).toBe(false)
    expect(r.filled).toBe(0)
    expect(r.total).toBe(7)
  })

  test('the next suggestion follows the build list order after adding a part', () => {
    const tv = product('tv')
    const r = nextParts('5.1', [line('display', tv)], { justAdded: 'display' })
    expect(r.missing[0]?.slot).toBe('receiver')
    expect(r.filled).toBe(1)
  })

  test('a just-added slot counts as filled before the build query catches up', () => {
    const r = nextParts('5.1', [], { justAdded: 'receiver' })
    expect(r.missing.some((m) => m.slot === 'receiver')).toBe(false)
    expect(r.filled).toBe(1)
  })

  test('speaker links carry the slot and the roles that fit it', () => {
    const r = nextParts('7.1.4', [])
    const height = r.missing.find((m) => m.slot === 'height')!
    expect(height.label).toBe('Choose height speakers')
    expect(height.href).toContain('slot=height')
    expect(height.href).toContain('role=')
    expect(height.speakers).toBe(4)
    expect(r.missing.find((m) => m.slot === 'center')?.speakers).toBeNull()
  })

  test('heights built into the fronts are filled, or only the rest is asked for', () => {
    const fronts = line('front', product('speaker', { role: 'tower', dolbyEnabled: true }), 2)
    const all = nextParts('5.1.2', [fronts])
    expect(all.missing.some((m) => m.slot === 'height')).toBe(false)
    expect(all.filled).toBe(2)
    expect(nextParts('5.1.4', [fronts]).missing.find((m) => m.slot === 'height')?.speakers).toBe(2)
  })

  test('soundbar builds ask for a soundbar, not a receiver or speakers', () => {
    const r = nextParts('soundbar', [line('display', product('tv'))], { justAdded: 'display' })
    expect(r.missing.map((m) => m.slot)).toEqual(['soundbar', 'source'])
  })

  test('a projector adds the screen to what is left', () => {
    const r = nextParts('2.0', [line('display', product('projector'))], { justAdded: 'display' })
    expect(r.missing[0]?.slot).toBe('screen')
  })

  test('owned parts fill their slot and are counted', () => {
    const avr = product('receiver')
    const tv = product('tv')
    const owned = new Set<string>([avr._id])
    const r = nextParts('2.0', [line('display', tv), line('receiver', avr)], { isOwned: (id) => owned.has(id) })
    expect(r.missing.some((m) => m.slot === 'receiver')).toBe(false)
    expect(r.owned).toBe(1)
  })

  test('a full build is complete', () => {
    const lines = [
      line('display', product('tv')),
      line('receiver', product('receiver')),
      line('front', product('speaker', { role: 'tower' }), 2),
      line('source', product('source')),
    ]
    const r = nextParts('2.0', lines)
    expect(r.complete).toBe(true)
    expect(r.missing).toEqual([])
    expect(r.filled).toBe(r.total)
  })

  test('parts in slots the layout skips are ignored', () => {
    const r = nextParts('2.0', [line('height', product('speaker', { role: 'height' }), 2)])
    expect(r.missing.some((m) => m.slot === 'height')).toBe(false)
    expect(r.total).toBe(4)
  })
})
