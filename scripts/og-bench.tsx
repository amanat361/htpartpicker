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
import { buildCardData, categoryCardData, categoryPicks, HOME_PARTS, homeRows, PHOTO_BOX, productCardData } from '@/components/og/model'
import { OG_CACHE, ogResponse, renderPhoto } from '@/components/og/og'
import type { FullProduct } from '@/components/product/types'
import { api } from '@/convex/_generated/api'
import { CATEGORY_BY_KEY } from '@/lib/catalog/categories'
import type { Category } from '@/lib/catalog/types'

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

const lines = found.flatMap((p, i) => (p ? [{ slot: (['display', 'receiver', 'front', 'subwoofer'] as const)[i], qty: i === 2 ? 2 : 1, product: p }] : []))
const bp = await photos(lines.map((l) => l.product.imageUrl), PHOTO_BOX.cell)
log(
  'build (4 parts)',
  bp.ms,
  await render('build', <BuildCard {...buildCardData({ title: 'Living room 5.1', layout: '5.1', total: 3459, unpriced: 0, parts: 5, tiles: lines as never }, bp.out)} />)
)
log('guide', 0, await render('guide', <GuideCard title="Plan your first home theater" description="The order to decide things in." topic="Planning" minutes={5} />))
log('private or missing build', 0, await render('message', <MessageCard title="A home theater build" subtitle="See the parts, the total and what works together." />))

console.log(`${'card'.padEnd(40)}${'photo ms'.padStart(10)}${'render ms'.padStart(11)}${'KB'.padStart(7)}`)
for (const r of rows) console.log(`${r.card.padEnd(40)}${r.photo.toFixed(0).padStart(10)}${r.render.toFixed(0).padStart(11)}${r.kb.toFixed(0).padStart(7)}`)
