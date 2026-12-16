import { describe, expect, test } from 'bun:test'
import {
  activeFilterCount,
  applyFilters,
  categoryNoun,
  displayPrice,
  enumOptions,
  loosenSuggestions,
  parseState,
  rangeBounds,
  serializeState,
  sortRows,
  type LeanProduct,
} from './model'
import { FACETS, type EnumFacet, type RangeFacet } from '@/lib/catalog'

let n = 0
function row(over: Partial<LeanProduct> & { specs?: Record<string, unknown> }): LeanProduct {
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
    msrp: null,
    bestPrice: null,
    bestRetailer: null,
    priceCount: 0,
    imageUrl: null,
    hidden: false,
    ...over,
    specs: { sizeIn: 65, panel: 'OLED', resolution: '4K', hdr: ['HDR10'], earc: true, ...over.specs },
  }
}

const rows = [
  row({ brand: 'LG', name: 'LG C5 65', bestPrice: 1800, specs: { sizeIn: 65, hdr: ['Dolby Vision', 'HDR10'] } }),
  row({ brand: 'Sony', name: 'Sony Bravia 8 55', bestPrice: 1400, specs: { sizeIn: 55, panel: 'OLED', earc: false } }),
  row({ brand: 'TCL', name: 'TCL QM8 75', bestPrice: null, msrp: 1200, specs: { sizeIn: 75, panel: 'Mini-LED' } }),
  row({ brand: 'Hisense', name: 'Hisense U8 65', bestPrice: null, msrp: null, specs: { sizeIn: 65, panel: 'Mini-LED' } }),
]

describe('url state', () => {
  test('round-trips enums with commas and plus signs, ranges and booleans', () => {
    const state = parseState('tv', new URLSearchParams())
    state.q = 'oled 65'
    state.enums.hdr = ['HDR10+', 'Dolby Vision']
    state.enums.brand = ['A, B Audio']
    state.ranges.price = { min: 500, max: null }
    state.bools.earc = true
    state.sort = { id: 'size', dir: 'desc' }
    state.compat = true
    const qs = serializeState('tv', state)
    const back = parseState('tv', new URLSearchParams(qs))
    expect(back).toEqual(state)
    expect(qs).toContain('price=500-')
    expect(qs).toContain('sort=-size')
  })

  test('ignores unknown keys, bad numbers and unsortable columns', () => {
    const s = parseState('tv', new URLSearchParams('foo=1&price=abc-&sort=hdr&earc=0'))
    expect(s.ranges).toEqual({})
    expect(s.sort).toBeNull()
    expect(s.bools).toEqual({})
    expect(activeFilterCount(s)).toBe(0)
  })
})

describe('filtering', () => {
  test('text matches every word across brand and name', () => {
    const s = parseState('tv', new URLSearchParams('q=sony 55'))
    expect(applyFilters(rows, 'tv', s).map((r) => r.brand)).toEqual(['Sony'])
  })

  test('price filter reads msrp when there is no retailer price and drops unpriced rows', () => {
    const s = parseState('tv', new URLSearchParams('price=1000-1500'))
    expect(applyFilters(rows, 'tv', s).map((r) => r.brand).sort()).toEqual(['Sony', 'TCL'])
    expect(displayPrice(rows[2])).toBe(1200)
  })

  test('array enum facets match any selected value; booleans keep true only', () => {
    const s = parseState('tv', new URLSearchParams('hdr=Dolby%20Vision&earc=1'))
    expect(applyFilters(rows, 'tv', s).map((r) => r.brand)).toEqual(['LG'])
  })

  test('enum option counts follow the other filters and keep fixed order', () => {
    const panel = FACETS.tv.find((f) => f.id === 'panel') as EnumFacet
    const opts = enumOptions(rows.slice(0, 2), rows, panel, [])
    expect(opts.map((o) => [o.value, o.count])).toEqual([
      ['OLED', 2],
      ['Mini-LED', 0],
    ])
  })

  test('range bounds snap outward to the step', () => {
    const size = FACETS.tv.find((f) => f.id === 'size') as RangeFacet
    expect(rangeBounds(rows, size)).toEqual({ min: 55, max: 75 })
  })
})

describe('sorting', () => {
  test('default is price ascending with unpriced last', () => {
    expect(sortRows(rows, 'tv', null).map((r) => r.brand)).toEqual(['TCL', 'Sony', 'LG', 'Hisense'])
  })
  test('descending keeps empty values last', () => {
    expect(sortRows(rows, 'tv', { id: 'price', dir: 'desc' }).map((r) => r.brand)).toEqual(['LG', 'Sony', 'TCL', 'Hisense'])
  })
})

describe('no results', () => {
  test('names the filter whose removal brings back the most rows', () => {
    const s = parseState('tv', new URLSearchParams('brand=Sony&panel=Mini-LED'))
    expect(applyFilters(rows, 'tv', s)).toHaveLength(0)
    const tips = loosenSuggestions(rows, 'tv', s, null)
    expect(tips[0]).toEqual({ id: 'brand', label: 'Brand', count: 2 })
  })
})

test('category nouns keep acronyms', () => {
  expect(categoryNoun({ label: 'AV receiver', plural: 'AV receivers' }, 2)).toBe('AV receivers')
  expect(categoryNoun({ label: 'TV', plural: 'TVs' }, 1)).toBe('TV')
  expect(categoryNoun({ label: 'TV', plural: 'TVs' }, 4)).toBe('TVs')
  expect(categoryNoun({ label: 'Projector screen', plural: 'Projector screens' }, 3)).toBe('projector screens')
})

describe('price availability', () => {
  const priced = row({ bestPrice: 900, priceCount: 2 })
  const msrpOnly = row({ bestPrice: null, msrp: 1500, priceCount: 0, releaseYear: 2019 })
  const bare = row({ bestPrice: null, msrp: null, priceCount: 0, releaseYear: 2017 })
  const all = [priced, msrpOnly, bare]

  test('round-trips through the URL and counts as a filter', () => {
    const s = parseState('tv', new URLSearchParams('avail=unpriced'))
    expect(s.avail).toBe('unpriced')
    expect(serializeState('tv', s)).toBe('avail=unpriced')
    expect(activeFilterCount(s)).toBe(1)
    expect(parseState('tv', new URLSearchParams('avail=junk')).avail).toBe('all')
  })

  test('unpriced keeps MSRP-only and bare rows; priced keeps sourced offers', () => {
    const base = parseState('tv', new URLSearchParams())
    expect(applyFilters(all, 'tv', { ...base, avail: 'unpriced' }).map((p) => p._id)).toEqual([msrpOnly._id, bare._id])
    expect(applyFilters(all, 'tv', { ...base, avail: 'priced' }).map((p) => p._id)).toEqual([priced._id])
  })

  test('no-results help offers to drop it', () => {
    const s = { ...parseState('tv', new URLSearchParams()), avail: 'unpriced' as const, q: 'zzz-nothing' }
    const tips = loosenSuggestions(all, 'tv', { ...s, q: '' , enums: { brand: ['Nope'] } }, null)
    expect(tips.some((t) => t.id === 'brand')).toBe(true)
  })
})
