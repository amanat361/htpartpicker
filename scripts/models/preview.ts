/**
 * Draw recipes next to the product photo, to check them.
 *
 *   nice bun scripts/models/preview.ts          # serves http://127.0.0.1:3110, one browser for everyone
 *   curl -s 'http://127.0.0.1:3110/sheet?slugs=kef-q350,kef-q150' -o sheet.png
 *   curl -s 'http://127.0.0.1:3110/sheet?slugs=kef-q350&finish=Walnut&big=1' -o big.png
 *   curl -s 'http://127.0.0.1:3110/finishes?slug=kef-q350' -o finishes.png
 *
 *   curl -s 'http://127.0.0.1:3110/grid?slug=kef-q350[&url=...][&crop=x,y,w,h]' -o grid.png
 *       a front-on photo, trimmed to the product, with an inch grid: read positions straight into a recipe.
 *       crop is in 0..1 of the original photo, to pick one speaker out of a pair.
 *   curl -s 'http://127.0.0.1:3110/over?slug=kef-q350[&url=][&crop=][&finish=]' -o over.png
 *       photo, model, and both laid over each other: edges that double are wrong.
 *
 * Reads the JSON files fresh on every request. Each row: photo, front, angle, back.
 */
import puppeteer from 'puppeteer-core'
import sharp from 'sharp'
import { Glob } from 'bun'
import { loadAll, modelFor, ROOT, type Loaded } from './load'

const PORT = Number(process.env.PORT ?? 3110)
const exe = process.env.CHROME ?? [...new Glob('*/chrome').scanSync({ cwd: `${process.env.HOME}/.agent-browser/browsers`, absolute: true })].sort().at(-1)
const js = await Bun.build({ entrypoints: [`${ROOT}scripts/models/page.ts`], target: 'browser', minify: true })
if (!js.success) throw new AggregateError(js.logs)
const code = await js.outputs[0]!.text()
const browser = await puppeteer.launch({ executablePath: exe, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], handleSIGTERM: false, handleSIGINT: false })
const page = await browser.newPage()
page.on('pageerror', (e) => console.error('page:', e))
await page.setContent('<body style="margin:0;background:#fff;font:13px sans-serif"><div id="o"></div></body>')
await page.addScriptTag({ content: code })

const photos = new Map<string, string>()
async function photo(url: string | null | undefined): Promise<string> {
  if (!url) return ''
  const had = photos.get(url)
  if (had !== undefined) return had
  let out = ''
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(15_000), headers: { 'User-Agent': 'Mozilla/5.0' } })
    if (r.ok) out = `data:${r.headers.get('content-type')?.split(';')[0] ?? 'image/jpeg'};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`
  } catch { /* no photo, the drawing still shows */ }
  photos.set(url, out)
  return out
}

type Cell = { title: string; note: string; photo: string; recipe: unknown; finish?: string }
async function sheet(cells: Cell[], size: number, views: string[]): Promise<Uint8Array> {
  await page.setViewport({ width: size * (views.length + 1) + 8, height: 400 })
  await page.evaluate(
    (cells, size, views) => {
      const draw = (window as unknown as { draw: (r: unknown, f: string | undefined, v: string, w: number, h: number) => string }).draw
      document.getElementById('o')!.innerHTML = cells
        .map((c) => {
          let pics = '', note = c.note
          try {
            pics = views.map((v) => { const [tris, url] = draw(c.recipe, c.finish, v, size, size).split('|'); if (v === 'angle') note += `, ${tris} triangles`; return `<img src="${url}" width="${size}" height="${size}">` }).join('')
          } catch (e) { pics = `<pre style="color:red;white-space:pre-wrap;width:${size * 2}px">${(e as Error).stack}</pre>` }
          return `<div style="padding:4px 6px 2px"><b>${c.title}</b> ${note}</div><div style="display:flex"><img src="${c.photo}" style="object-fit:contain;width:${size}px;height:${size}px;background:#fff">${pics}</div>`
        })
        .join('')
    },
    cells, size, views
  )
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))))
  return (await (await page.$('#o'))!.screenshot({ type: 'png' })) as Uint8Array
}

function cellsFor(slugs: string[], all: Loaded, finish?: string): Promise<Cell[]> {
  return Promise.all(
    slugs.map(async (slug) => {
      const m = modelFor(slug, all)
      const ph = all.photos[slug]
      const f = ph?.finishes?.find((x) => x.name === finish)
      return { title: slug, note: `(${m.level}) ${m.recipe.size.join(' x ')} in${finish ? `, ${finish}` : ''}`, photo: await photo(f?.imageUrl ?? ph?.imageUrl ?? all.rows.get(slug)!.imageUrl), recipe: m.recipe, finish }
    })
  )
}

/** The photo cut down to the product (white or transparent ground), so its edges are the product's edges. */
async function trimmed(url: string, crop?: string): Promise<Buffer> {
  const r = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { 'User-Agent': 'Mozilla/5.0' } })
  if (!r.ok) throw new Error(`photo: HTTP ${r.status}`)
  let img = sharp(Buffer.from(await r.arrayBuffer())).flatten({ background: '#fff' })
  if (crop) {
    const { width, height } = await img.metadata()
    const [x, y, w, h] = crop.split(',').map(Number) as [number, number, number, number]
    img = sharp(await img.extract({ left: Math.round(x * width!), top: Math.round(y * height!), width: Math.floor(w * width!), height: Math.floor(h * height!) }).toBuffer())
  }
  return img.trim({ background: '#fff', threshold: 18 }).png().toBuffer()
}

/** Pixels per inch and canvas size for a front view of w x h inches. */
const fit = (w: number, h: number) => { const k = Math.min(1100 / w, 1100 / h); return { k, W: Math.round(w * k), H: Math.round(h * k) } }

async function grid(pic: Buffer, w: number, h: number): Promise<Buffer> {
  const { k, W, H } = fit(w, h)
  const step = [0.5, 1, 2, 5].find((s) => s * k > 42) ?? 10
  const lines: string[] = []
  for (let x = Math.ceil(-w / 2 / step) * step; x <= w / 2; x += step) lines.push(`<path d="M${(x + w / 2) * k} 0V${H}" stroke="${x === 0 ? '#f0f' : '#0af'}" stroke-width="${x === 0 ? 1.6 : 0.8}"/><text x="${(x + w / 2) * k + 2}" y="11" font-size="12" fill="#d00">${x}</text>`)
  for (let y = 0; y <= h; y += step) lines.push(`<path d="M0 ${H - y * k}H${W}" stroke="#0af" stroke-width="0.8"/><text x="2" y="${H - y * k - 2}" font-size="12" fill="#d00">${y}</text>`)
  return sharp(pic).resize(W, H, { fit: 'fill' }).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="DejaVu Sans">${lines.join('')}</svg>`) }]).png().toBuffer()
}

async function over(pic: Buffer, recipe: unknown, finish: string | undefined, w: number, h: number): Promise<Buffer> {
  const { W, H } = fit(w, h)
  const url = await page.evaluate((r, f, W, H) => (window as unknown as { draw: (r: unknown, f: string | undefined, v: string, w: number, h: number) => string }).draw(r, f, 'flat', W, H).split('|')[1]!, recipe, finish, W, H)
  const model = Buffer.from(url.split(',')[1]!, 'base64')
  const photo = await sharp(pic).resize(W, H, { fit: 'fill' }).png().toBuffer()
  const half = await sharp(model).removeAlpha().ensureAlpha(0.5).png().toBuffer()
  const mix = await sharp(photo).composite([{ input: half }]).png().toBuffer()
  return sharp({ create: { width: W * 3 + 20, height: H, channels: 3, background: '#fff' } }).composite([{ input: photo, left: 0, top: 0 }, { input: model, left: W + 10, top: 0 }, { input: mix, left: W * 2 + 20, top: 0 }]).png().toBuffer()
}

let turn: Promise<unknown> = Promise.resolve()
Bun.serve({
  port: PORT,
  hostname: '127.0.0.1',
  idleTimeout: 255,
  fetch(req) {
    const u = new URL(req.url)
    const q = (k: string) => u.searchParams.get(k) ?? undefined
    const job = turn.then(async () => {
      try {
        const all = await loadAll()
        const big = q('big') ? 640 : 300
        if (u.pathname === '/sheet') return new Response((await sheet(await cellsFor((q('slugs') ?? '').split(',').filter(Boolean).slice(0, 12), all, q('finish')), big, ['front', 'angle', ...(q('back') ? ['back'] : [])])) as BodyInit, { headers: { 'content-type': 'image/png' } })
        if (u.pathname === '/finishes') {
          const slug = q('slug') ?? ''
          const names = modelFor(slug, all).recipe.finishes?.map((f) => f.name) ?? []
          return new Response((await sheet((await Promise.all(names.map((f) => cellsFor([slug], all, f)))).flat(), big, ['front', 'angle'])) as BodyInit, { headers: { 'content-type': 'image/png' } })
        }
        if (u.pathname === '/grid' || u.pathname === '/over') {
          const slug = q('slug') ?? ''
          const { recipe } = modelFor(slug, all)
          const ph = all.photos[slug]
          const src = q('url') ?? ph?.finishes?.find((x) => x.name === q('finish'))?.imageUrl ?? ph?.imageUrl ?? all.rows.get(slug)!.imageUrl
          if (!src) throw new Error('no photo: pass url=')
          const pic = await trimmed(src, q('crop'))
          const [w, h] = recipe.size
          return new Response((u.pathname === '/grid' ? await grid(pic, w, h) : await over(pic, recipe, q('finish'), w, h)) as BodyInit, { headers: { 'content-type': 'image/png' } })
        }
        return new Response('GET /grid?slug=a, /over?slug=a, /sheet?slugs=a,b[&finish=][&big=1][&back=1] or /finishes?slug=a\n', { status: 404 })
      } catch (e) {
        return new Response(`${(e as Error).message}\n`, { status: 400 })
      }
    })
    turn = job.catch(() => {})
    return job
  },
})
console.log(`http://127.0.0.1:${PORT}`)
for (const s of ['SIGTERM', 'SIGINT'] as const) process.on(s, () => void browser.close().finally(() => process.exit(0)))
