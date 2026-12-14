import { describe, expect, test } from 'bun:test'
import { applyFilters, countMissing, parseState, serializeState, type LeanProduct } from './model'
import { sanitize } from './compare-store'
import { facetsFor, type RangeFacet } from '@/lib/catalog'

let n = 0
function row(bestPrice: number | null, msrp: number | null = null): LeanProduct {
  n += 1
  return {
    _id: `id${n}` as LeanProduct['_id'],
    slug: `p-${n}`,
    category: 'tv',
    brand: 'LG',
    model: `M${n}`,
    name: `LG TV ${n}`,
    family: null,
    releaseYear: 2025,
    tier: 'mid',
    msrp,
    bestPrice,
    bestRetailer: null,
    priceCount: 0,
    imageUrl: null,
    hidden: false,
    specs: { sizeIn: 65, panel: 'OLED', resolution: '4K', hdr: ['HDR10'], earc: true },
  }
}

describe('url passthrough', () => {
  test('a filter change keeps ?slot= and other unknown params', () => {
    const live = new URLSearchParams('slot=surround&q=lg&utm=x')
    const state = parseState('tv', live)
    const qs = serializeState('tv', { ...state, q: 'sony' }, live)
    const out = new URLSearchParams(qs)
    expect(out.get('slot')).toBe('surround')
    expect(out.get('utm')).toBe('x')
    expect(out.get('q')).toBe('sony')
    expect(out.getAll('q')).toHaveLength(1)
  })
})

describe('range filters and missing values', () => {
  const rows = [row(500), row(1500), row(null), row(null, 900)]
  const price = facetsFor('tv').find((f) => f.id === 'price') as RangeFacet

  test('a set range hides rows without data; the flag brings them back and round-trips', () => {
    const state = parseState('tv', new URLSearchParams('price=400-'))
    expect(applyFilters(rows, 'tv', state)).toHaveLength(3)
    expect(countMissing(rows, price)).toBe(1)
    const withNulls = parseState('tv', new URLSearchParams('price=400-&priceNull=1'))
    expect(applyFilters(rows, 'tv', withNulls)).toHaveLength(4)
    expect(serializeState('tv', withNulls)).toBe('price=400-&priceNull=1')
  })
})

describe('compare store sanitize', () => {
  test('drops non-arrays, bad items and unknown categories', () => {
    const out = sanitize({
      tv: [{ id: 'a', name: 'A', brand: 'B', imageUrl: 3 }, { id: 1 }, 'x', { id: 'a', name: 'A', brand: 'B' }],
      receiver: { not: 'an array' },
      nope: [{ id: 'z', name: 'Z', brand: 'Z' }],
    })
    expect(out).toEqual({ tv: [{ id: 'a', name: 'A', brand: 'B', imageUrl: null }] })
    expect(sanitize(null)).toEqual({})
    expect(sanitize([1, 2])).toEqual({})
  })
})

describe('slot hint', () => {
  test('?slot=front judges a center speaker for Front L/R', async () => {
    const { likelySlot } = await import('./use-compat')
    const center = { ...row(300), category: 'speaker', specs: { role: 'center' } } as unknown as LeanProduct
    expect(likelySlot(center, null, 'front')).toBe('front')
    expect(likelySlot(center, null)).toBe('center')
    // A hint for another category is ignored.
    expect(likelySlot(center, null, 'display')).toBe('center')
  })
})

describe('table column fitting', () => {
  test('speaker names keep room at 1440px; wider tables show more specs', async () => {
    const { fittingCount } = await import('./browse-table')
    const { COLUMNS } = await import('@/lib/catalog')
    const at1440 = fittingCount(COLUMNS.speaker, 944)
    expect(at1440).toBeGreaterThanOrEqual(2)
    expect(at1440).toBeLessThanOrEqual(4)
    expect(fittingCount(COLUMNS.speaker, 1600)).toBeGreaterThan(at1440)
    expect(fittingCount(COLUMNS.speaker, 300)).toBe(2)
  })
})
