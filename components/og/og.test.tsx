import { describe, expect, test } from 'bun:test'
import sharp from 'sharp'
import { productJsonLd, pageMetadata, breadcrumbJsonLd } from '@/lib/seo'
import { BuildCard, CategoryCard, GuideCard, HomeCard, MessageCard, ProductCard } from './cards'
import { buildCardData, buildPhotos, categoryPicks, homeRows, productCardData, rankParts } from './model'
import { clip, fitSize, measure, OG_CACHE, ogResponse, renderPhoto } from './og'
import { wrapText } from './text'

/** WhatsApp drops previews over ~300 KB; keep well under it. */
const BUDGET = 150 * 1024

async function render(card: React.ReactElement) {
  const res = await ogResponse(card, OG_CACHE.catalog)
  const buf = Buffer.from(await res.arrayBuffer())
  const meta = await sharp(buf).metadata()
  return { res, buf, meta }
}

function expectCard({ res, buf, meta }: Awaited<ReturnType<typeof render>>) {
  expect(res.headers.get('content-type')).toBe('image/jpeg')
  expect(res.headers.get('cache-control')).toBe(OG_CACHE.catalog)
  expect(meta.format).toBe('jpeg')
  expect([meta.width, meta.height]).toEqual([1200, 630])
  expect(buf.length).toBeLessThan(BUDGET)
}

/** An 800 px product shot on white with a wide margin, like the catalog's, as a data: URL. */
async function marginPhoto() {
  const box = await sharp({ create: { width: 400, height: 200, channels: 3, background: '#1b2350' } }).png().toBuffer()
  const png = await sharp({ create: { width: 800, height: 800, channels: 3, background: '#ffffff' } })
    .composite([{ input: box, left: 200, top: 300 }])
    .webp()
    .toBuffer()
  return `data:image/webp;base64,${png.toString('base64')}`
}

const product = {
  brand: 'LG',
  name: 'LG C6 OLED 55"',
  category: 'tv',
  specs: { sizeIn: 55, panel: 'OLED', refreshHz: 120 },
  bestPrice: 1299.99,
  msrp: 1499,
  prices: [{ retailer: 'Best Buy', price: 1299.99 }],
} as never

describe('renderPhoto', () => {
  test('trims the white margin and fits the box as JPEG', async () => {
    const uri = await renderPhoto(await marginPhoto(), 440, 440)
    expect(uri?.startsWith('data:image/jpeg;base64,')).toBe(true)
    const meta = await sharp(Buffer.from(uri!.split(',')[1], 'base64')).metadata()
    // The 2:1 box, not the square canvas around it.
    expect(meta.width).toBe(440)
    expect(meta.height).toBeGreaterThan(200)
    expect(meta.height).toBeLessThan(240)
  })

  test('null for no url, a bad url or a non-image', async () => {
    expect(await renderPhoto(null, 100, 100)).toBeNull()
    expect(await renderPhoto('http://127.0.0.1:9/nothing.webp', 100, 100, 500)).toBeNull()
    expect(await renderPhoto('data:text/plain;base64,aGVsbG8=', 100, 100)).toBeNull()
  })

  test('a blank image still converts (trim would remove everything)', async () => {
    const blank = await sharp({ create: { width: 50, height: 50, channels: 3, background: '#ffffff' } }).png().toBuffer()
    expect(await renderPhoto(`data:image/png;base64,${blank.toString('base64')}`, 100, 100)).not.toBeNull()
  })
})

describe('cards render to a 1200x630 JPEG under budget', () => {
  test('product with a photo', async () => {
    const photo = await renderPhoto(await marginPhoto(), 440, 440)
    expectCard(await render(<ProductCard {...productCardData(product, photo)} />))
  })

  test('product without a photo draws the art, and a long name still fits', async () => {
    const long = { ...(product as object), name: 'LG C6 OLED evo 55 inch 4K Smart TV with Dolby Vision, 144 Hz and four HDMI 2.1 ports' } as never
    expectCard(await render(<ProductCard {...productCardData(long, null)} />))
  })

  test('build with 1 to 12 parts, no photos', async () => {
    const slots = ['display', 'receiver', 'front', 'subwoofer', 'center', 'surround', 'rear', 'height', 'amplifier', 'screen', 'source', 'source'] as const
    for (const n of [1, 2, 3, 4, 5, 9, 12]) {
      const lines = slots.slice(0, n).map((slot, i) => ({
        slot,
        qty: 1,
        product: { _id: `p${i}`, name: 'Klipsch Reference Premiere RP-8060FA II Atmos Tower', category: 'speaker', specs: { role: 'tower' }, imageUrl: null },
      })) as never
      const data = buildCardData({ title: 'Living room', layout: '5.1.2', total: 4200, unpriced: 1, parts: n, ranked: rankParts(lines) }, [])
      expect(data.meta).toBe(`5.1.2 · ${n} ${n === 1 ? 'part' : 'parts'}, 1 unpriced`)
      expect(data.tiles.length + data.others.length).toBe(n)
      expectCard(await render(<BuildCard {...data} />))
    }
  })

  test('home, offline (no catalog): art and no total', async () => {
    const data = homeRows([null, null, null, null], [])
    expect(data.total).toBeNull()
    expectCard(await render(<HomeCard {...data} />))
  })

  test('category, guide and message', async () => {
    expectCard(await render(<CategoryCard plural="AV receivers" description="Receivers by channel count." count={40} from="$299" items={[]} />))
    expectCard(await render(<GuideCard title="Plan your first home theater" description="Where to start." topic="Planning" minutes={5} />))
    expectCard(await render(<MessageCard title="A home theater build" subtitle="See the parts." />))
  })
})

describe('model', () => {
  test('product card: brand stripped from the name, retailer note, three chips at most', () => {
    const d = productCardData(product, null)
    expect(d.name).toBe('C6 OLED 55"')
    expect(d.price).toBe('$1,300')
    expect(d.priceNote).toBe('at Best Buy')
    expect(d.chips.length).toBeLessThanOrEqual(3)
  })

  test('build parts: one per slot first, display leading, a product once', () => {
    const line = (slot: string, id = slot) => ({ slot, qty: 1, product: { _id: id } })
    const ranked = rankParts([line('surround', 'a'), line('rear', 'a'), line('subwoofer', 'b'), line('front'), line('subwoofer', 'c'), line('display'), line('receiver')] as never)
    expect(ranked.map((l) => l.product._id as string)).toEqual(['display', 'receiver', 'front', 'b', 'a', 'c'])
  })

  test('build photos use the chosen finish', () => {
    const product = { _id: 'q', imageUrl: 'main', finishes: [{ name: 'Black', imageUrl: 'black' }, { name: 'Walnut', imageUrl: 'walnut' }, { name: 'White' }] }
    const url = (finish?: string) => buildPhotos([{ slot: 'front', qty: 2, product, finish }] as never)[0]!.url
    expect([url(), url('Walnut'), url('White'), url('Gone')]).toEqual(['black', 'walnut', 'main', 'black'])
  })

  test('wrapText keeps words whole and lines inside the width', () => {
    const fits = (t: string) => measure.medium(t, 22) <= 268
    const long = wrapText('Definitive Technology Dymension DM95 On-Wall Surrounds (pair)', 2, fits)
    expect(long.lines.length).toBe(2)
    expect(long.lines.every(fits)).toBe(true)
    expect(long.lines[1]).toMatch(/^\S.* \S+…$/)
    expect('Definitive Technology Dymension DM95 On-Wall Surrounds (pair)').toContain(long.lines[1]!.slice(0, -1))
    expect(wrapText('KEF Q350', 2, fits)).toEqual({ lines: ['KEF Q350'], clean: true })
    expect(wrapText('x'.repeat(90), 2, fits).lines.every(fits)).toBe(true)
    expect(wrapText('', 2, fits).lines).toEqual([])
  })

  test('category picks prefer photographed parts spread across the price list', () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({ _id: String(i), imageUrl: i % 2 ? `u${i}` : null })) as never[]
    const picks = categoryPicks(rows as never)
    expect(picks.map((p: { _id: string }) => p._id)).toEqual(['1', '3', '7', '9'])
  })

  test('home total counts the front pair twice', () => {
    const p = (price: number) => ({ name: 'x', bestPrice: price, msrp: null, category: 'tv', specs: {} }) as never
    expect(homeRows([p(1000), p(500), p(300), p(400)], []).total).toBe('$2,500')
  })

  test('clip and fitSize', () => {
    expect(clip('one two three four', 12)).toBe('one two…')
    expect(fitSize('abc', [[2, 70], [10, 50]])).toBe(50)
    expect(fitSize('a'.repeat(40), [[2, 70], [10, 50]])).toBe(50)
  })
})

describe('seo helpers', () => {
  test('pageMetadata sets canonical, og:url and the large card together', () => {
    const m = pageMetadata({ title: 'TVs', description: 'All TVs.', path: '/products/tvs' })
    expect(m.alternates?.canonical).toBe('/products/tvs')
    expect((m.openGraph as { url?: string }).url).toBe('/products/tvs')
    expect((m.twitter as { card?: string }).card).toBe('summary_large_image')
    expect(m.robots).toBeUndefined()
    expect(pageMetadata({ title: 'x', description: 'y', path: '/b/1', noindex: true }).robots).toEqual({ index: false, follow: true })
  })

  test('productJsonLd: AggregateOffer with prices, no offer with only an MSRP', () => {
    const base = { slug: 'lg-c6', name: 'LG C6', brand: 'LG', categoryLabel: 'TV', summary: 's', imageUrl: null, msrp: 1500 }
    const agg = productJsonLd({ ...base, prices: [{ price: 1300, retailer: 'A' }, { price: 1400, retailer: 'B' }] })
    expect(agg.offers).toMatchObject({ '@type': 'AggregateOffer', lowPrice: 1300, highPrice: 1400, offerCount: 2 })
    expect(agg.url).toMatch(/\/product\/lg-c6$/)
    expect(productJsonLd({ ...base, prices: [] }).offers).toBeUndefined()
    expect(productJsonLd({ ...base, msrp: null, prices: [] }).offers).toBeUndefined()
  })

  test('breadcrumbs are absolute and numbered from 1', () => {
    const b = breadcrumbJsonLd([{ name: 'Parts', path: '/products' }, { name: 'TVs', path: '/products/tvs' }])
    expect(b.itemListElement[1]).toMatchObject({ position: 2, name: 'TVs' })
    expect(b.itemListElement[1].item).toMatch(/^https:\/\/.+\/products\/tvs$/)
  })
})
