import { describe, expect, test } from 'bun:test'
import type { Doc, Id } from '@/convex/_generated/dataModel'
import {
  chooseHref,
  isMissing,
  joinLines,
  keySpecs,
  layoutDescription,
  powerSummary,
  slotRows,
  totalsOf,
  type BuildLine,
  type LeanProduct,
} from './model'
import { lineCost } from '@/lib/build/cost'

let n = 0
function product(category: LeanProduct['category'], specs: Record<string, unknown>, price: number | null = 100): LeanProduct {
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
    bestPrice: price,
    bestRetailer: price === null ? null : 'Amazon',
    priceCount: price === null ? 0 : 1,
    imageUrl: null,
    specs,
    hidden: false,
  }
}

const line = (slot: BuildLine['slot'], qty: number, p: LeanProduct): BuildLine => ({ slot, qty, product: p })

describe('line pricing', () => {
  test('pair-priced speakers cost one price per two speakers', () => {
    const pair = product('speaker', { role: 'bookshelf', soldAs: 'pair' }, 500)
    expect(lineCost(line('front', 2, pair))).toBe(500)
    expect(lineCost(line('surround', 3, pair))).toBe(1000)
  })
  test('single speakers and other parts cost price × qty', () => {
    const single = product('speaker', { role: 'height', soldAs: 'single' }, 150)
    expect(lineCost(line('height', 4, single))).toBe(600)
    const sub = product('subwoofer', {}, 700)
    expect(lineCost(line('subwoofer', 2, sub))).toBe(1400)
  })
  test('falls back to msrp, then null', () => {
    const p = product('receiver', {}, null)
    expect(lineCost(line('receiver', 1, p))).toBe(120)
    const none = { ...product('receiver', {}, null), msrp: null }
    expect(lineCost(line('receiver', 1, none))).toBeNull()
  })
  test('totals count lines and unpriced parts', () => {
    const none = { ...product('source', {}, null), msrp: null }
    const t = totalsOf([line('display', 1, product('tv', {}, 1000)), line('source', 1, none)])
    expect(t).toEqual({ total: 1000, priced: 1, unpriced: 1, parts: 2 })
  })
})

describe('slotRows', () => {
  test('up-firing drivers in the fronts count toward the heights', () => {
    const fronts = line('front', 2, product('speaker', { role: 'tower', soldAs: 'single', dolbyEnabled: true }))
    const height = (layout: string, lines: BuildLine[]) => slotRows(layout, lines).rows.find((r) => r.slot === 'height')
    expect(height('7.2.4', [fronts])).toMatchObject({ target: 2, builtIn: 2, covered: false })
    expect(isMissing(height('7.2.4', [fronts])!)).toBe(true)
    expect(height('5.1.2', [fronts])).toMatchObject({ target: 0, builtIn: 2, covered: true, unused: false })
    expect(isMissing(height('5.1.2', [fronts])!)).toBe(false)
    expect(height('5.1', [fronts])).toBeUndefined()
  })
  test('5.1.2 shows the layout slots, optional ones under add more', () => {
    const { rows, addable } = slotRows('5.1.2', [])
    expect(rows.map((r) => r.slot)).toEqual(['display', 'receiver', 'front', 'center', 'surround', 'height', 'subwoofer', 'source'])
    expect(addable).toEqual(['screen', 'amplifier'])
    expect(rows.find((r) => r.slot === 'height')?.target).toBe(2)
  })
  test('a projector makes the screen a required slot', () => {
    const { rows, addable } = slotRows('5.1', [line('display', 1, product('projector', {}))])
    expect(rows.some((r) => r.slot === 'screen')).toBe(true)
    expect(addable).not.toContain('screen')
  })
  test('a TV build does not offer a screen', () => {
    const { rows, addable } = slotRows('5.1', [line('display', 1, product('tv', {}))])
    expect(rows.some((r) => r.slot === 'screen')).toBe(false)
    expect(addable).not.toContain('screen')
  })
  test('2.0 has no center or subwoofer row; sub is addable', () => {
    const { rows, addable } = slotRows('2.0', [])
    expect(rows.map((r) => r.slot)).toEqual(['display', 'receiver', 'front', 'source'])
    expect(addable).toContain('subwoofer')
  })
  test('7.1.4 has rears and four heights', () => {
    const { rows } = slotRows('7.1.4', [])
    expect(rows.find((r) => r.slot === 'rear')?.target).toBe(2)
    expect(rows.find((r) => r.slot === 'height')?.target).toBe(4)
  })
  test('soundbar setup swaps receiver and speakers for a soundbar', () => {
    const { rows, addable } = slotRows('soundbar', [])
    expect(rows.map((r) => r.slot)).toEqual(['display', 'soundbar', 'source'])
    expect(addable).toEqual(['screen', 'subwoofer'])
  })
  test('parts in a slot the layout skips still show, flagged unused', () => {
    const h = product('speaker', { role: 'height', soldAs: 'pair' })
    const { rows } = slotRows('5.1', [line('height', 2, h)])
    const row = rows.find((r) => r.slot === 'height')
    expect(row?.unused).toBe(true)
  })
})

describe('helpers', () => {
  test('choose links carry the slot', () => {
    expect(chooseHref('center')).toBe('/products/speakers?slot=center&role=center,bookshelf')
    expect(chooseHref('display', 'projector')).toBe('/products/projectors?slot=display')
  })
  test('layout descriptions', () => {
    expect(layoutDescription('7.2.4')).toBe('7 around you, 4 overhead, 2 subwoofers')
    expect(layoutDescription('2.0')).toBe('2 speakers, no subwoofer')
  })
  test('key specs pick three facts', () => {
    expect(keySpecs(product('tv', { sizeIn: 65, panel: 'OLED', refreshHz: 120 }))).toEqual([
      { value: 65, unit: '"' },
      { value: 'OLED' },
      { value: 120, unit: 'Hz' },
    ])
    expect(keySpecs(product('subwoofer', { driverIn: 12, driverCount: 2, ampWattsRms: 800, enclosure: 'Sealed' }))[0]).toEqual({
      value: '2× 12',
      unit: '"',
    })
  })
  test('power summary narrows the speaker range', () => {
    const rec = product('receiver', { wattsPerChannel: 105, minImpedanceOhms: 6, subOutputs: 2 })
    const a = product('speaker', { role: 'tower', soldAs: 'pair', powerMinW: 50, powerMaxW: 200, impedanceOhms: 8 })
    const b = product('speaker', { role: 'center', soldAs: 'single', powerMinW: 30, powerMaxW: 150, impedanceOhms: 6 })
    const p = powerSummary([line('receiver', 1, rec), line('front', 2, a), line('center', 1, b)])
    expect(p).toMatchObject({ ampWatts: 105, speakerMinW: 50, speakerMaxW: 150, minSpeakerOhms: 6, receiverMinOhms: 6, subOutputs: 2 })
  })
  test('joinLines drops items whose product is gone', () => {
    const p = product('tv', {})
    const build = {
      items: [
        { slot: 'display', productId: p._id, qty: 1 },
        { slot: 'receiver', productId: 'gone' as Id<'products'>, qty: 1 },
      ],
    } as unknown as Doc<'builds'>
    expect(joinLines(build, [p])).toEqual([{ slot: 'display', qty: 1, product: p }])
  })
  test('joinLines carries the chosen finish', () => {
    const p = product('speaker', {})
    const build = { items: [{ slot: 'front', productId: p._id, qty: 2, finish: 'Walnut' }] } as unknown as Doc<'builds'>
    expect(joinLines(build, [p])[0]!.finish).toBe('Walnut')
  })
})

describe('copy names', () => {
  test('duplicates and clones read "Copy of <name>"', async () => {
    const { copyName } = await import('./model')
    expect(copyName('Living room 7.2.4')).toBe('Copy of Living room 7.2.4')
    expect(copyName('Copy of Living room')).toBe('Copy of Living room')
    expect(copyName('x'.repeat(90))).toHaveLength(80)
  })
})

describe('compat verdict', () => {
  test('the header counts notes alongside problems', async () => {
    const { verdictOf } = await import('./compat-panel')
    const mk = (severity: 'error' | 'warning' | 'note' | 'ok', id: string) => ({ id, severity, title: id, detail: '', slots: [], productIds: [] })
    expect(verdictOf([mk('error', 'a'), mk('warning', 'b'), mk('note', 'c')]).text).toBe('1 problem, 1 thing to check, 1 note')
    expect(verdictOf([mk('error', 'a'), mk('note', 'c'), mk('note', 'd')]).text).toBe('1 problem, 2 notes')
    expect(verdictOf([mk('note', 'c'), mk('ok', 'd')]).text).toBe('No problems found, 1 note')
  })
  test('empty slots fold into one line after the real conflicts', async () => {
    const { displayIssues, verdictOf } = await import('./compat-panel')
    const miss = (slot: 'center' | 'surround' | 'height') => ({ id: `layout-missing-${slot}`, severity: 'warning' as const, title: `No ${slot}`, detail: '', slots: [slot], productIds: [] })
    const conflict = { id: 'impedance', severity: 'error' as const, title: '4 ohm speakers', detail: '', slots: [], productIds: [] }
    const shown = displayIssues([miss('center'), miss('surround'), miss('height'), conflict])
    expect(shown.map((i) => i.title)).toEqual(['4 ohm speakers', '3 slots left to fill'])
    expect(verdictOf([miss('center'), miss('surround'), conflict]).text).toBe('1 problem, 1 thing to check')
  })
})
