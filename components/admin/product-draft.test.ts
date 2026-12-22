import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { computeBestPrice, type CatalogProduct } from '@/lib/catalog/types'
import { blankDraft, draftFromProduct, productFromDraft, sameDraft, slugify, todayIso, validateDraft } from './product-draft'

const rows = JSON.parse(readFileSync(join(import.meta.dir, '../../data/catalog/receiver.json'), 'utf8')) as CatalogProduct[]

describe('product draft', () => {
  test('a catalog row round-trips unchanged and validates', () => {
    for (const row of rows.slice(0, 10)) {
      const draft = draftFromProduct({ ...row, hidden: false })
      expect(validateDraft(draft)).toEqual({})
      const back = productFromDraft(draft)
      expect(back).toEqual({ ...row, specs: back.specs })
      expect(computeBestPrice(back)).toBe(computeBestPrice(row))
    }
  })

  test('finishes survive an edit', () => {
    const finishes = [{ name: 'Black', hex: '#111111', imageUrl: 'https://x.test/a.jpg' }, { name: 'White' }]
    expect(productFromDraft(draftFromProduct({ ...rows[0]!, finishes, hidden: false })).finishes).toEqual(finishes)
  })

  test('a blank draft starts hidden and reports required fields in plain words', () => {
    const d = blankDraft('tv')
    expect(d.hidden).toBe(true)
    const issues = validateDraft(d)
    expect(issues.brand).toBe('Required.')
    expect(issues.slug).toBe('Use lowercase letters, numbers and single dashes.')
    expect(issues['specs.sizeIn']).toBe('Required.')
  })

  test('prices: bad numbers and links are flagged per row', () => {
    const d = draftFromProduct({ ...rows[0]!, hidden: false })
    d.prices = [{ key: 1, retailer: 'Amazon', price: 'abc', url: 'amazon.com' }]
    const issues = validateDraft(d)
    expect(issues['prices.0.price']).toBe('Enter a number.')
    expect(issues['prices.0.url']).toBe('Enter a full link starting with https://')
  })

  test('slugify', () => {
    expect(slugify('Sony', 'Bravia 8 II', '65"')).toBe('sony-bravia-8-ii-65')
    expect(slugify('B&W', '702 S3')).toBe('b-and-w-702-s3')
    expect(slugify('Denon', 'AVR-X3800H')).toBe('denon-avr-x3800h')
  })

  test('sameDraft ignores row keys', () => {
    const a = draftFromProduct({ ...rows[0]!, hidden: false })
    const b = draftFromProduct({ ...rows[0]!, hidden: false })
    expect(sameDraft(a, b)).toBe(true)
    b.name = 'x'
    expect(sameDraft(a, b)).toBe(false)
  })

  test('todayIso', () => {
    expect(todayIso(new Date(2026, 11, 4))).toBe('2026-12-04')
  })
})
