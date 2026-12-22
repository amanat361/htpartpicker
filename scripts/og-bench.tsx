/**
 * Social image benchmark: renders every card from real catalog data outside Next and prints, per
 * card, the photo time (fetch + sharp, what a cold cache pays), the render time (Satori + resvg +
 * JPEG, what every uncached hit pays) and the bytes sent. Read-only against the Convex deployment
 * in NEXT_PUBLIC_CONVEX_URL (.env.local: dev).
 *
 *   bun scripts/og-bench.tsx [outDir]
 *
 * With outDir the images are written there to look at. Timings are single runs on a shared box:
 * compare runs, not absolute numbers. The photo column is mostly network to Convex storage.
 */
import { ConvexHttpClient } from 'convex/browser'
import type { ReactElement } from 'react'
import { BuildCard, CategoryCard, GuideCard, HomeCard, MessageCard, ProductCard } from '@/components/og/cards'
import { totalsOf, type BuildLine } from '@/components/build/model'
import { buildCardData, buildPhotos, categoryCardData, categoryPicks, HOME_PARTS, homeRows, PHOTO_BOX, productCardData, rankParts } from '@/components/og/model'
import { OG_CACHE, ogResponse, renderPhoto } from '@/components/og/og'
import type { FullProduct } from '@/components/product/types'
import { api } from '@/convex/_generated/api'
import { CATEGORY_BY_KEY } from '@/lib/catalog/categories'
import type { Category, Slot } from '@/lib/catalog/types'

const outDir = process.argv[2]
const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!)

async function render(name: string, card: ReactElement) {
  const t = performance.now()
  const buf = new Uint8Array(await (await ogResponse(card, OG_CACHE.catalog)).arrayBuffer())
  const ms = performance.now() - t
  if (outDir) await Bun.write(`${outDir}/${name}.jpg`, buf)
  return { ms, kb: buf.length / 1024 }
}

async function photos(urls: (string | null | undefined)[], box: { width: number; height: number }) {
  const t = performance.now()
  const out = await Promise.all(urls.map((u) => renderPhoto(u, box.width, box.height)))
  return { out, ms: performance.now() - t }
}

const rows: { card: string; photo: number; render: number; kb: number }[] = []
const log = (card: string, photo: number, r: { ms: number; kb: number }) => rows.push({ card, photo, render: r.ms, kb: r.kb })

// Warm up Satori's wasm and the fonts, which a long-lived server has already paid.
await render('warmup', <MessageCard title="warm" subtitle="up" />)

const slugs = ['lg-c6-oled-55', 'epson-pro-cinema-ls12000', 'denon-avr-s980h', 'klipsch-reference-r-600f', 'svs-sb-1000-pro', 'monolith-htp-1']
for (const slug of slugs) {
  const p = (await convex.query(api.products.getBySlug, { slug })) as FullProduct | null
  if (!p) continue
  const ph = await photos([p.imageUrl], PHOTO_BOX.product)
  log(`product ${slug}${p.imageUrl ? '' : ' (art)'}`, ph.ms, await render(`product-${slug}`, <ProductCard {...productCardData(p, ph.out[0])} />))
}

const found = (await Promise.all(HOME_PARTS.map((h) => convex.query(api.products.getBySlug, { slug: h.slug })))) as (FullProduct | null)[]
const hp = await photos(
  found.map((p) => p?.imageUrl),
  { width: PHOTO_BOX.row.width * 2, height: PHOTO_BOX.row.height * 2 }
)
log('home', hp.ms, await render('home', <HomeCard {...homeRows(found, hp.out)} />))

for (const cat of ['tv', 'speaker', 'receiver'] as Category[]) {
  const list = await convex.query(api.products.listByCategory, { category: cat })
  const picks = categoryPicks(list)
  const ph = await photos(picks.map((p) => p.imageUrl), PHOTO_BOX.cell)
  log(`category ${cat}`, ph.ms, await render(`category-${cat}`, <CategoryCard {...categoryCardData(CATEGORY_BY_KEY[cat], list, picks, ph.out)} />))
}

/** Build cards from catalog slugs: the common sizes and the ones that break layouts. */
type Case = { file: string; title: string; layout: string; parts: [Slot, string, number?, string?][]; noPhotos?: boolean }
const FULL: Case['parts'] = [
  ['display', 'sony-vpl-xw7000es'],
  ['screen', 'stewart-wsdq135hst13g4ezx'],
  ['receiver', 'marantz-av-10'],
  ['amplifier', 'marantz-amp-10'],
  ['front', 'kef-r11-meta', 2],
  ['center', 'kef-r2-meta'],
  ['surround', 'kef-r3-meta', 4],
  ['rear', 'kef-r3-meta', 2],
  ['height', 'kef-ci200rr-thx', 6],
  ['subwoofer', 'svs-sb17-ultra-revolution', 4],
  ['source', 'magnetar-udp900-mkii'],
  ['source', 'apple-tv-4k-4th-gen-128gb'],
]
const NINE: Case['parts'] = [
  ['display', 'lg-c6-oled-65'],
  ['receiver', 'denon-avr-x3800h'],
  ['front', 'kef-q350', 2],
  ['center', 'polk-es35'],
  ['surround', 'polk-signature-elite-es20', 2],
  ['height', 'polk-es90', 2],
  ['subwoofer', 'svs-pb-1000-pro'],
  ['source', 'sony-playstation-5-pro'],
  ['source', 'microsoft-xbox-series-x'],
]
const LONG: Case['parts'] = [
  ['display', 'tcl-qm6k-65'],
  ['receiver', 'yamaha-rx-v4a'],
  ['front', 'klipsch-reference-premiere-rp-6203f', 2],
  ['center', 'klipsch-rp-5203c'],
  ['surround', 'definitive-technology-dymension-dm95', 2],
  ['subwoofer', 'elac-debut-2-s10-2'],
]
const CASES: Case[] = [
  { file: 'build-01', title: 'First part', layout: '2.0', parts: [['front', 'kef-q350', 2]] },
  { file: 'build-02', title: 'Desk setup', layout: '2.1', parts: [['front', 'kef-q350', 2], ['subwoofer', 'svs-sb-1000-pro']] },
  {
    file: 'build-03-soundbar',
    title: 'Apartment soundbar',
    layout: 'soundbar',
    parts: [['display', 'samsung-s90f-oled-65'], ['soundbar', 'samsung-hw-q990f'], ['source', 'apple-tv-4k-4th-gen-128gb']],
  },
  { file: 'build-04', title: 'Living room 5.1', layout: '5.1', parts: [NINE[0], NINE[1], NINE[2], NINE[6]] },
  { file: 'build-05', title: '5.1 build', layout: '5.1', parts: NINE.slice(0, 5) },
  { file: 'build-09', title: 'Bright living room, movies and games', layout: '5.1.2', parts: NINE },
  { file: 'build-12', title: 'Dedicated theater', layout: '9.4.6', parts: FULL },
  { file: 'build-long-names', title: 'The basement theater we have been planning since the house was finished', layout: '7.2.4', parts: LONG },
  { file: 'build-no-photos', title: 'No photos yet', layout: '5.1.2', parts: NINE, noPhotos: true },
]
for (const c of CASES) {
  const found = await Promise.all(c.parts.map(([, slug]) => convex.query(api.products.getBySlug, { slug })))
  const lines = c.parts.flatMap(([slot, slug, qty = 1, finish], i): BuildLine[] => {
    const p = found[i]
    if (!p) console.warn(`${c.file}: no product ${slug}`)
    return p ? [{ slot, qty, finish, product: (c.noPhotos ? { ...p, imageUrl: null, finishes: undefined } : p) as unknown as BuildLine['product'] }] : []
  })
  const totals = totalsOf(lines)
  const ranked = rankParts(lines)
  const t = performance.now()
  const pics = await Promise.all(buildPhotos(ranked).map((p) => renderPhoto(p.url, p.width, p.height)))
  const ms = performance.now() - t
  log(c.file, ms, await render(c.file, <BuildCard {...buildCardData({ title: c.title, layout: c.layout, ...totals, ranked }, pics)} />))
}
log('guide', 0, await render('guide', <GuideCard title="Plan your first home theater" description="The order to decide things in." topic="Planning" minutes={5} />))
log('private or missing build', 0, await render('message', <MessageCard title="A home theater build" subtitle="See the parts, the total and what works together." />))

console.log(`${'card'.padEnd(40)}${'photo ms'.padStart(10)}${'render ms'.padStart(11)}${'KB'.padStart(7)}`)
for (const r of rows) console.log(`${r.card.padEnd(40)}${r.photo.toFixed(0).padStart(10)}${r.render.toFixed(0).padStart(11)}${r.kb.toFixed(0).padStart(7)}`)
