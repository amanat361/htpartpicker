import { describe, expect, test } from 'bun:test'
import { similarProducts } from './similar'

type Tier = 'budget' | 'mid' | 'premium' | 'flagship'

function row(
  slug: string,
  opts: { category?: string; family?: string | null; tier?: Tier; price?: number | null; specs?: Record<string, unknown> } = {}
) {
  return {
    _id: slug,
    slug,
    category: opts.category ?? 'speaker',
    family: opts.family ?? null,
    tier: opts.tier ?? 'mid',
    bestPrice: opts.price === undefined ? 500 : opts.price,
    specs: opts.specs ?? { role: 'tower' },
  }
}

describe('similarProducts', () => {
  test('skips the product itself and its own family', () => {
    const self = row('a', { family: 'fam' })
    const out = similarProducts(self, [self, row('b', { family: 'fam' }), row('c')])
    expect(out.map((r) => r.slug)).toEqual(['c'])
  })

  test('prefers the same speaker role over a closer price', () => {
    const self = row('tower', { price: 500 })
    const out = similarProducts(self, [
      row('center', { price: 500, specs: { role: 'center' } }),
      row('tower2', { price: 900 }),
    ])
    expect(out[0]?.slug).toBe('tower2')
  })

  test('ranks by price ratio and tier', () => {
    const self = row('x', { price: 1000, tier: 'premium' })
    const out = similarProducts(self, [
      row('far', { price: 4000, tier: 'flagship' }),
      row('near', { price: 1100, tier: 'premium' }),
      row('mid', { price: 700, tier: 'mid' }),
    ])
    expect(out.map((r) => r.slug)).toEqual(['near', 'mid', 'far'])
  })

  test('keeps at most two rows per other family and respects the limit', () => {
    const self = row('x')
    const many = Array.from({ length: 6 }, (_, i) => row(`f${i}`, { family: 'other', price: 500 + i }))
    const out = similarProducts(self, [...many, row('solo', { price: 2000 })], 5)
    expect(out.filter((r) => r.family === 'other')).toHaveLength(2)
    expect(out.map((r) => r.slug)).toContain('solo')
  })

  test('TVs close in size beat a far size at the same price', () => {
    const self = row('tv65', { category: 'tv', specs: { sizeIn: 65 } })
    const out = similarProducts(self, [
      row('tv85', { category: 'tv', specs: { sizeIn: 85 } }),
      row('tv65b', { category: 'tv', specs: { sizeIn: 65 } }),
    ])
    expect(out[0]?.slug).toBe('tv65b')
  })

  test('unpriced rows still rank, after priced near matches', () => {
    const self = row('x', { price: 500 })
    const out = similarProducts(self, [row('unpriced', { price: null }), row('priced', { price: 520 })])
    expect(out.map((r) => r.slug)).toEqual(['priced', 'unpriced'])
  })
})
