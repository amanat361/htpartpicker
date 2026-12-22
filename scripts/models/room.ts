/**
 * Pictures of the live 3D room with real builds in it: `nice bun scripts/models/room.ts <out dir> [name...] [view numbers...]`.
 * Name only the builds and views you need: software rendering takes a few seconds per picture.
 */
import puppeteer from 'puppeteer-core'
import { Glob } from 'bun'
import { mkdir } from 'node:fs/promises'
import { DEFAULT_STATE, type PlannerState } from '../../lib/planner/state'
import type { Slot } from '../../lib/catalog/types'
import type { View } from '../../lib/room3d/room'
import { loadAll, modelFor, ROOT } from './load'

type Part = [Slot, string, number?, string?]
const BUILDS: Record<string, { state: Partial<PlannerState>; parts: Part[]; soundbar?: boolean }> = {
  kef: {
    state: { layout: '5.1', displayType: 'tv', sizeIn: 65, widthFt: 13, lengthFt: 16, seatDistanceFt: 9 },
    parts: [['display', 'lg-c3-oled-65'], ['receiver', 'denon-avr-x1600h'], ['front', 'kef-q350', 2, 'Satin Black'], ['center', 'kef-q650c'], ['surround', 'kef-q150', 2], ['subwoofer', 'svs-pb-2000-pro']],
  },
  atmos: {
    state: { layout: '5.1.4', displayType: 'projector', sizeIn: 120, widthFt: 15, lengthFt: 20, seatDistanceFt: 12 },
    parts: [['display', 'epson-home-cinema-ls11000'], ['receiver', 'denon-avr-x3800h'], ['front', 'klipsch-reference-premiere-rp-8263fa', 2], ['center', 'klipsch-rp-504c-ii'], ['surround', 'klipsch-rp-500m-ii', 2], ['height', 'klipsch-rp-500sa-ii', 2], ['subwoofer', 'svs-pb-2000', 2]],
  },
  big: {
    state: { layout: '7.2.4', displayType: 'projector', sizeIn: 135, widthFt: 18, lengthFt: 26, heightFt: 9, seatDistanceFt: 12, rows: 2, seatsPerRow: 4 },
    parts: [['display', 'epson-pro-cinema-ls12000'], ['receiver', 'denon-avr-x4800h'], ['front', 'kef-r7-meta', 2], ['center', 'kef-r2-meta'], ['surround', 'kef-q150', 2], ['rear', 'kef-q150', 2], ['height', 'kef-ci200qr', 4], ['subwoofer', 'svs-pb-2000', 2]],
  },
  bar: {
    state: { layout: '5.1', displayType: 'tv', sizeIn: 77, widthFt: 14, lengthFt: 14, seatDistanceFt: 9 },
    parts: [['display', 'lg-c3-oled-77'], ['soundbar', 'sonos-arc-ultra']],
    soundbar: true,
  },
}
const VIEWS: { view: View; night?: boolean; pick?: string; w: number; h: number }[] = [
  { view: 'overview', w: 1000, h: 625, pick: 'front' },
  { view: 'seat', w: 1000, h: 625 },
  { view: 'overview', night: true, w: 1000, h: 625 },
  { view: 'top', w: 358, h: 447 },
]

const [dir = '.qa/room', ...rest] = process.argv.slice(2)
const views = rest.filter((r) => /^\d$/.test(r)).map(Number)
const names = rest.filter((r) => !/^\d$/.test(r))
await mkdir(dir, { recursive: true })
const all = await loadAll()
const js = await Bun.build({ entrypoints: [`${ROOT}scripts/models/room-page.ts`], target: 'browser', minify: true })
const still = Buffer.from(await Bun.file(`${ROOT}public/room/still.webp`).arrayBuffer()).toString('base64')
const code = (await js.outputs[0]!.text()).replace('/room/still.webp', `data:image/webp;base64,${still}`)
const exe = process.env.CHROME ?? [...new Glob('*/chrome').scanSync({ cwd: `${process.env.HOME}/.agent-browser/browsers`, absolute: true })].sort().at(-1)
const browser = await puppeteer.launch({ executablePath: exe, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => console.error('page:', e))
  await page.setContent('<body style="margin:0"></body>')
  await page.addScriptTag({ content: code })
  for (const [name, b] of Object.entries(BUILDS)) {
    if (names.length && !names.includes(name)) continue
    const lines = b.parts.flatMap(([slot, slug, qty = 1, finish]) => {
      const p = all.rows.get(slug)
      if (!p) { console.warn(`${name}: no ${slug}`); return [] }
      return [{ slot, qty, slug, name: p.name, category: p.category, specs: p.specs, recipe: modelFor(slug, all).recipe, finish }]
    })
    const d = lines.find((l) => l.category === 'projector')?.specs as { throwRatioMin?: number; throwRatioMax?: number; ust?: boolean } | undefined
    const projector = d?.throwRatioMin ? { name: '', throwRatioMin: d.throwRatioMin, throwRatioMax: d.throwRatioMax ?? d.throwRatioMin, ust: d.ust === true } : null
    for (const [i, v] of VIEWS.entries()) {
      if (views.length && !views.includes(i)) continue
      await page.setViewport({ width: v.w, height: v.h })
      await page.evaluate((s, w, h) => (window as unknown as { shot: (s: unknown, w: number, h: number) => Promise<void> }).shot(s, w, h), { state: { ...DEFAULT_STATE, ...b.state }, lines, projector, soundbar: b.soundbar, ...v } as never, v.w, v.h)
      await page.screenshot({ path: `${dir}/${name}-${i}.png` as `${string}.png` })
    }
    console.log(name)
  }
} finally {
  await browser.close()
}
