/**
 * Which drawing a product gets. In order: its own recipe; a sibling's from the same line, stretched to
 * its size; one worked out from its spec sheet (drivers, enclosure) in the brand's look; a plain
 * stand-in of the right size. Pure: runs in scripts/models/compile.ts, tests and the browser.
 */
import type { Body, Finish, Model, Part, Recipe, RecipeEntry } from './recipe'

export type ModelProduct = {
  slug: string
  category: string
  brand: string
  name: string
  family?: string | null
  specs: Record<string, unknown>
}
/** Sizes the catalog has no field for (players, projectors, soundbar height), from data/photos. */
export type Dims = { widthIn?: number | null; heightIn?: number | null; depthIn?: number | null }

const n = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined)
const r2 = (v: number) => Math.round(v * 100) / 100

// ---------------------------------------------------------------------------
// Size
// ---------------------------------------------------------------------------

const KIND_SIZE: Record<string, [number, number, number]> = {
  Streamer: [4.2, 0.9, 4.2],
  Console: [11, 14, 5],
  'Disc Player': [16.9, 2.6, 9],
}
const ROLE_SIZE: Record<string, [number, number, number]> = {
  tower: [8.5, 39, 13],
  bookshelf: [7.5, 13, 10],
  center: [19, 7, 9.5],
  surround: [9, 11, 6],
  height: [7, 6.5, 9.5],
  'atmos-module': [7, 6, 9.5],
  'satellite-pack': [4.5, 7, 5],
  'in-ceiling': [9.4, 9.4, 4.5],
  'in-wall': [9, 14, 3.8],
}

/** Width, height, depth in inches: measured where we have it, else typical for its kind. */
export function sizeOf(p: ModelProduct, dims?: Dims): [number, number, number] {
  const s = p.specs
  const w = n(s.widthIn) ?? n(dims?.widthIn)
  const h = n(s.heightIn) ?? n(dims?.heightIn)
  const d = n(s.depthIn) ?? n(dims?.depthIn)
  const or = (t: [number, number, number]): [number, number, number] => [w ?? t[0], h ?? t[1], d ?? t[2]]
  switch (p.category) {
    case 'tv': {
      const dia = n(s.sizeIn) ?? 65
      return or([r2(dia * 0.872 + 0.5), r2(dia * 0.49 + 0.9), s.panel === 'OLED' || s.panel === 'QD-OLED' ? 1.6 : 2.4])
    }
    case 'screen': {
      const dia = n(s.diagonalIn) ?? 100
      const [a, b] = String(s.aspect ?? '16:9').split(':').map(Number)
      const k = dia / Math.hypot(a || 16, b || 9)
      return [w ?? r2((a || 16) * k), h ?? r2((b || 9) * k), 1.5]
    }
    case 'receiver': return or([17.1, 6.6, 14.5])
    case 'amplifier': return or([17, (n(s.channels) ?? 5) > 4 ? 7 : 4.5, 16])
    case 'subwoofer': {
      const dr = n(s.driverIn) ?? 12
      return or([dr + 3.5, dr + 4.5, dr + (s.enclosure === 'Ported' ? 8 : 4)])
    }
    case 'soundbar': return or([40, 2.6, 4.5])
    case 'projector': return or(s.ust === true ? [21, 5, 13.5] : [14, 5, 11.5])
    case 'source': return or(KIND_SIZE[String(s.kind)] ?? [10, 2.5, 8])
    default: return or(ROLE_SIZE[String(s.role)] ?? [8, 13, 10])
  }
}

// ---------------------------------------------------------------------------
// Stretching a sibling
// ---------------------------------------------------------------------------

const near = (a: number, b: number) => Math.abs(a / b - 1) < 0.015

/** The same drawing at another size: positions stretch, drivers and corners stay round. */
export function scaleRecipe(r: Recipe, size: [number, number, number]): Recipe {
  const [sx, sy, sz] = [size[0] / r.size[0], size[1] / r.size[1], size[2] / r.size[2]]
  if (near(sx, 1) && near(sy, 1) && near(sz, 1)) return { ...r, size }
  const k = Math.min(sx, sy)
  const x = (v: number | undefined) => (v === undefined ? undefined : r2(v * sx))
  const y = (v: number | undefined) => (v === undefined ? undefined : r2(v * sy))
  const z = (v: number | undefined) => (v === undefined ? undefined : r2(v * sz))
  const clean = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T
  const body = (b: Body): Body => {
    if (b.k === 'rod') return { ...b, from: [x(b.from[0])!, y(b.from[1])!, z(b.from[2])!], to: [x(b.to[0])!, y(b.to[1])!, z(b.to[2])!], d: r2(b.d * k) }
    const at = { x: x(b.x), y: y(b.y), z: z(b.z) }
    switch (b.k) {
      case 'box': return clean({ ...b, ...at, w: x(b.w), h: y(b.h), d: z(b.d) })
      case 'plan': return clean({ ...b, ...at, h: y(b.h), pts: b.pts.map(([a, c]): [number, number] => [x(a)!, z(c)!]) })
      case 'side': return clean({ ...b, ...at, w: x(b.w), pts: b.pts.map(([a, c]): [number, number] => [z(a)!, y(c)!]) })
      case 'face': return clean({ ...b, ...at, d: z(b.d), pts: b.pts.map(([a, c]): [number, number] => [x(a)!, y(c)!]) })
      case 'turn': return clean({ ...b, ...at, pts: b.pts.map(([a, c]): [number, number] => [r2(a * Math.min(sx, sz)), y(c)!]) })
    }
  }
  const part = (p: Part): Part => {
    const f = p.f ?? 'front'
    const at = p.at.map(([a, b]): [number, number] =>
      f === 'top' ? [x(a)!, z(b)!] : f === 'left' || f === 'right' || f === 'sides' ? [z(a)!, y(b)!] : f === 'slant' ? [x(a)!, r2(b * Math.hypot(sy, sz) * Math.SQRT1_2)] : [x(a)!, y(b)!]
    )
    const q = { ...p, at } as Part
    if ('d' in q && typeof q.d === 'number') q.d = r2(q.d * k)
    if ('plate' in q && q.plate) q.plate = r2(q.plate * k)
    if (q.k === 'woofer' && q.capD) q.capD = r2(q.capD * k)
    if (q.k === 'horn' || q.k === 'ribbon') Object.assign(q, { w: r2(q.w * k), h: r2(q.h * k) })
    if (q.k === 'panel' || q.k === 'grille' || q.k === 'picture') Object.assign(q, { w: x(q.w), h: y(q.h) })
    if (q.k === 'port' && q.w) Object.assign(q, { w: x(q.w), h: y(q.h) })
    if (q.k === 'label') q.h = r2(q.h * k)
    return q
  }
  return clean({
    ...r,
    size,
    bodies: r.bodies?.map(body),
    parts: r.parts?.map(part),
    baffle: r.baffle && clean({ ...r.baffle, w: x(r.baffle.w), h: y(r.baffle.h), y: y(r.baffle.y) }),
  })
}

/** Follow `like` to a full recipe at this product's size. */
export function expand(slug: string, entries: Record<string, RecipeEntry>, size?: [number, number, number], seen: string[] = []): Recipe | null {
  const e = entries[slug]
  if (!e) return null
  if (!('like' in e)) return e
  if (seen.includes(slug)) throw new Error(`like loop: ${[...seen, slug].join(' -> ')}`)
  const base = expand(e.like, entries, undefined, [...seen, slug])
  if (!base) throw new Error(`${slug}: like ${e.like}, which has no recipe`)
  const { like: _, ...own } = e
  return { ...scaleRecipe(base, own.size ?? size ?? base.size), ...own, size: own.size ?? size ?? base.size }
}

// ---------------------------------------------------------------------------
// From the spec sheet
// ---------------------------------------------------------------------------

type Style = { cone?: string; ring?: string; trim?: string; cab?: string; tweeter?: 'dome' | 'horn' | 'ribbon' | 'coax'; tw?: string; cap?: 'dome' | 'dish' | 'bullet' }
/** What each maker's drivers look like, for speakers nobody has drawn yet. */
export const BRANDS: Record<string, Style> = {
  Klipsch: { cone: 'copper', ring: 'black-plastic', trim: 'copper', tweeter: 'horn' },
  KEF: { cone: 'silver-cone', tweeter: 'coax' },
  JBL: { cone: 'black-cone', tweeter: 'horn' },
  'Bowers & Wilkins': { cone: 'silver-cone', ring: 'aluminium', cap: 'bullet' },
  MartinLogan: { cone: 'black-cone', tweeter: 'ribbon', tw: 'copper' },
  GoldenEar: { cab: 'gloss-black', tweeter: 'ribbon' },
  Emotiva: { tweeter: 'ribbon', tw: 'aluminium', cone: 'glass-fibre' },
  RSL: { cone: 'kevlar' },
  DALI: { cone: '#5a2f28 satin' },
  Focal: { cone: 'grey-cone', trim: 'aluminium' },
  'Monitor Audio': { cone: 'silver-cone', cap: 'dish', trim: 'gold' },
  Polk: { cone: 'grey-cone' },
  Wharfedale: { cone: 'glass-fibre' },
  Yamaha: { cone: 'white-cone' },
  'Sonus faber': { cab: 'walnut', cone: 'grey-cone' },
  SVS: { cone: 'glass-fibre', ring: 'aluminium' },
  Paradigm: { cone: 'silver-cone' },
  Revel: { cone: 'silver-cone' },
  PSB: { cone: 'grey-cone' },
}

/** '1" dome tweeter, 6" midrange, 2x 6.5" bass' -> diameters, big ones first. */
export function parseDrivers(text: unknown): { woofers: number[]; tweeter: 'dome' | 'horn' | 'ribbon' | null; tweeterD: number } {
  const woofers: number[] = []
  let tweeter: 'dome' | 'horn' | 'ribbon' | null = null
  let tweeterD = 1
  for (const chunk of String(text ?? '').split(/[,;+]|\band\b|\bwith\b/i)) {
    const m = /(?:(\d|two|three|four|dual|twin|triple|quad)\s*(?:x|×|\s)\s*)?(\d+(?:\.\d+)?|\d+[- ]\d\/\d)\s*(?:"|”|''|-?\s*in\b|-?inch)/i.exec(chunk)
    const small = /tweet|dome|ribbon|amt|folded|horn|compression|diaphragm/i.test(chunk) && !/woof|mid|bass|cone/i.test(chunk)
    const count = m?.[1] ? ({ two: 2, dual: 2, twin: 2, three: 3, triple: 3, four: 4, quad: 4 }[m[1].toLowerCase()] ?? Number(m[1])) : 1
    const [whole, frac] = (m?.[2] ?? '').split(/[- ]/)
    const size = m ? Number(whole) + (frac ? Number(frac.split('/')[0]) / Number(frac.split('/')[1]) : 0) : 0
    if (small || (size > 0 && size <= 2)) {
      tweeter = /ribbon|amt|folded|motion/i.test(chunk) ? 'ribbon' : /horn|tractrix|compression|waveguide/i.test(chunk) ? 'horn' : 'dome'
      if (size > 0 && size <= 2) tweeterD = size
    } else if (size > 2 && size < 20) for (let i = 0; i < Math.min(count, 6); i++) woofers.push(size)
  }
  return { woofers: woofers.sort((a, b) => b - a), tweeter, tweeterD }
}

function tweeterPart(at: [number, number], room: number, st: Style, kind: 'dome' | 'horn' | 'ribbon' | null, d: number): Part {
  const k = kind === 'horn' || st.tweeter === 'horn' ? 'horn' : kind === 'ribbon' || st.tweeter === 'ribbon' ? 'ribbon' : 'tweeter'
  if (k === 'horn') return { k, at: [at], w: r2(room), h: r2(room), tip: 'aluminium' }
  if (k === 'ribbon') return { k, at: [at], w: r2(Math.min(1.4, room * 0.4)), h: r2(Math.min(2.2, room * 0.6)), m: st.tw ?? 'gold' }
  return { k: 'tweeter', at: [at], d, plate: r2(Math.min(4, room)) }
}

function speaker(p: ModelProduct, size: [number, number, number], st: Style): Recipe {
  const [W, H, D] = size
  const role = String(p.specs.role)
  const { woofers: found, tweeter, tweeterD } = parseDrivers(p.specs.drivers)
  const base = { size, parts: [] as Part[] }
  if (role === 'in-ceiling' || role === 'in-wall') {
    const round = role === 'in-ceiling' && near(W, H)
    // Hung with its face to the room: a thin white grille, with nothing behind it to see.
    return { ...base, bodies: [round ? { k: 'box', d: 0.35, z: D / 2 - 0.18, cr: W / 2, r: 0.12, m: 'white-perf' } : { k: 'box', d: 0.35, z: D / 2 - 0.18, r: 0.1, m: 'white-perf' }] }
  }
  const module = role === 'atmos-module' || (role === 'height' && H < W * 1.6 && D > H * 1.05)
  if (module) {
    const lo = H * 0.45
    const d = Math.min(W * 0.7, found[0] ?? 4.5)
    return {
      ...base,
      bodies: [{ k: 'side', pts: [[-D / 2, 0], [D / 2, 0], [D / 2, lo], [-D / 4, H], [-D / 2, H]], r: 0.12 }],
      parts: [
        { k: 'woofer', f: 'slant', at: [[0, D * 0.27]], d, cap: st.cap },
        { ...tweeterPart([0, D * 0.62], W * 0.42, st, tweeter, tweeterD), f: 'slant' },
      ],
    }
  }
  const wide = W > H * 1.3
  const across = wide ? H : W
  const woofers = (found.length ? found : [across * 0.72]).map((d) => Math.min(d * 1.06, across - 0.7))
  const parts: Part[] = []
  if (wide) {
    // Center: woofers either side of the tweeter.
    const list = woofers.length % 2 ? [...woofers, ...(woofers.length === 1 && W > H * 2 ? [woofers[0]!] : [])] : woofers
    const mid = list.length % 2 ? list.pop() : undefined
    const room = Math.min(mid ?? H * 0.62, H - 1)
    let edge = room / 2 + 0.5
    for (let i = list.length - 2; i >= 0; i -= 2) {
      const d = Math.min(list[i]!, (W / 2 - edge) / Math.max(1, i / 2 + 1) - 0.2)
      if (d < 1.5) break
      parts.push({ k: 'woofer', at: [[r2(-edge - d / 2), H / 2], [r2(edge + d / 2), H / 2]], d: r2(d), cap: st.cap })
      edge += d + 0.35
    }
    if (st.tweeter === 'coax') parts.push({ k: 'coax', at: [[0, H / 2]], d: r2(room) })
    else if (mid) parts.push({ k: 'woofer', at: [[0, r2(mid / 2 + 0.35)]], d: r2(mid), cap: st.cap }, tweeterPart([0, r2(H - 1.1)], 1.8, st, tweeter, tweeterD))
    else parts.push(tweeterPart([0, H / 2], room * 0.9, st, tweeter, tweeterD))
  } else {
    let top = H - 0.5
    if (st.tweeter === 'coax') {
      const d = Math.min(...woofers)
      parts.push({ k: 'coax', at: [[0, r2(top - d / 2)]], d: r2(d) })
      top -= d + 0.4
      woofers.splice(woofers.indexOf(d), 1)
      if (!found.length || H < 20) woofers.length = Math.min(woofers.length, 1)
    } else {
      const hornish = tweeter === 'horn' || st.tweeter === 'horn'
      const room = hornish ? Math.min(W - 0.8, 9) : Math.min(W * 0.55, 4)
      parts.push(tweeterPart([0, r2(top - room / 2)], room, st, tweeter, tweeterD))
      top -= room + 0.35
    }
    for (const d0 of [...woofers].reverse()) {
      const d = Math.min(d0, top - 0.6)
      if (d < 2) break
      parts.push({ k: 'woofer', at: [[0, r2(top - d / 2)]], d: r2(d), cap: st.cap })
      top -= d + 0.4
    }
  }
  return { ...base, bodies: [{ k: 'box', r: 0.14 }], parts, ...(role === 'tower' ? { feet: { h: Math.min(1.2, H * 0.03), k: 'spikes' as const } } : {}) }
}

function subwoofer(p: ModelProduct, size: [number, number, number], st: Style): Recipe {
  const [W, H] = size
  const ported = p.specs.enclosure === 'Ported'
  const count = Math.min(2, n(p.specs.driverCount) ?? 1)
  const d = r2(Math.min((n(p.specs.driverIn) ?? 12) * 1.03, W - 1.2, (H - 2) / (count === 2 && H > W * 1.5 ? 2 : 1)))
  const tall = count === 2 && H > W * 1.5
  const mid = 1 + (H - 1) / 2
  const low = ported && H > d + 5
  const parts: Part[] = tall
    ? [{ k: 'woofer', at: [[0, r2(mid - d / 2 - 0.4)], [0, r2(mid + d / 2 + 0.4)]], d, cap: 'dome', capD: d * 0.42 }]
    : [{ k: 'woofer', at: [[0, r2(low ? H - 1 - d / 2 : mid)]], d, cap: 'dome', capD: d * 0.42 }]
  if (low) parts.push({ k: 'port', at: [[-W * 0.22, 1 + (H - d - 2) / 2], [W * 0.22, 1 + (H - d - 2) / 2]], d: r2(Math.min(4, H - d - 3)) })
  return { size, bodies: [{ k: 'box', r: 0.3 }], parts, feet: { h: 1 }, finishes: st.cab ? [{ name: 'Black', cab: st.cab }] : undefined }
}

const wordmark = (p: ModelProduct) => p.brand.toUpperCase()

function electronics(p: ModelProduct, size: [number, number, number]): Recipe {
  const [W, H, D] = size
  const f: Finish = { name: 'Black', cab: 'satin-black' }
  if (p.category === 'receiver')
    return {
      size, finishes: [f], feet: { h: 0.7 }, bodies: [{ k: 'box', r: 0.12 }],
      parts: [
        { k: 'panel', at: [[0, H * 0.62]], w: W * 0.5, h: H * 0.26, t: 0.06, m: 'glass' },
        { k: 'panel', at: [[0, H * 0.62]], z: 0.05, w: W * 0.2, h: H * 0.05, t: 0.03, m: 'display-blue' },
        { k: 'knob', at: [[-W * 0.39, H * 0.6], [W * 0.39, H * 0.6]], d: Math.min(2.4, H * 0.36), t: 0.9, m: 'black-metal' },
        { k: 'label', at: [[0, H * 0.87]], text: wordmark(p), h: H * 0.055, m: 'light-grey', space: 0.12 },
      ],
    }
  if (p.category === 'amplifier')
    return {
      size, finishes: [f], feet: { h: 0.7 }, bodies: [{ k: 'box', r: 0.12 }],
      parts: [
        { k: 'panel', at: [[0, H * 0.55]], w: W, h: H * 0.12, t: 0.08, m: 'black-metal' },
        { k: 'panel', at: [[0, H * 0.28]], w: 0.4, h: 0.4, r: 0.2, m: 'display-blue' },
        { k: 'label', at: [[0, H * 0.8]], text: wordmark(p), h: Math.min(0.5, H * 0.09), m: 'light-grey', space: 0.12 },
      ],
    }
  if (p.category === 'projector') {
    const ust = p.specs.ust === true
    return {
      size, finishes: [{ name: 'White', cab: ust ? 'dark-grey' : 'satin-white' }], feet: { h: 0.5 }, bodies: [{ k: 'box', r: Math.min(0.9, H * 0.18) }],
      parts: ust
        ? [{ k: 'grille', at: [[0, H * 0.5]], w: W * 0.94, h: H * 0.6, t: 0.2 }, { k: 'panel', f: 'top', at: [[0, -D * 0.25]], w: W * 0.4, h: D * 0.22, t: 0.05, m: 'glass' }]
        : [{ k: 'lens', at: [[W * 0.18, H * 0.54]], d: Math.min(4.5, H * 0.66) }],
    }
  }
  // Players and streamers
  const box = H < 1.6
  return {
    size, finishes: [f], ...(box ? {} : { feet: { h: 0.35, d: 1 } }), bodies: [{ k: 'box', r: box ? 0.3 : 0.12, cr: box ? undefined : 0.12 }],
    parts: box ? [] : [{ k: 'panel', at: [[0, H * 0.55]], w: W * 0.94, h: H * 0.3, t: 0.05, m: 'glass' }],
  }
}

export function display(p: ModelProduct, size: [number, number, number]): Recipe {
  const [W, H, D] = size
  if (p.category === 'tv') {
    // The set hangs on the wall: a thin panel with the electronics box on its lower back.
    return {
      size, finishes: [{ name: 'Black', cab: 'satin-black' }],
      bodies: [{ k: 'box', d: 0.55, z: D / 2 - 0.28, r: 0.08, m: 'black-metal' }, { k: 'box', w: W * 0.84, h: H * 0.66, d: Math.max(0.4, D - 0.5), y: H * 0.06, z: -0.25, r: 0.2, m: 'matte-black' }],
      parts: [{ k: 'panel', at: [[0, H / 2]], w: W - 0.12, h: H - 0.12, t: 0.01, m: 'glass' }, { k: 'picture', at: [[0, H / 2 + 0.12]], w: W - 0.7, h: H - 0.9 }],
    }
  }
  const type = String(p.specs.type ?? '')
  const drop = /motor|retract|pull|floor|roll/i.test(type)
  const b = drop ? 1.4 : /zero|thin/i.test(p.name) ? 0.4 : 2.4
  return {
    size: [r2(W + 2 * b), r2(H + 2 * b), 1.6],
    bodies: drop ? [{ k: 'box', d: 0.12, r: 0.02, m: 'matte-black' }, { k: 'box', w: W + 9, h: 5, d: 5, y: H + 2 * b, r: 0.5, m: 'satin-white' }] : [{ k: 'box', r: 0.08, m: '#0c0c0e cloth' }],
    parts: [{ k: 'picture', at: [[0, H / 2 + b]], z: drop ? -0.72 : 0, w: W, h: H }],
  }
}

/** A drawing from the spec sheet, or a plain one when the sheet says little. */
export function fromSpecs(p: ModelProduct, dims?: Dims): Model {
  const size = sizeOf(p, dims)
  const st = BRANDS[p.brand] ?? {}
  const measured = n(p.specs.widthIn) !== undefined || n(dims?.widthIn) !== undefined
  const look: Finish = { name: 'Black', cab: st.cab ?? 'black-ash', cone: st.cone, ring: st.ring, trim: st.trim }
  if (p.category === 'speaker') {
    const drivers = parseDrivers(p.specs.drivers).woofers.length > 0
    return { recipe: { finishes: [look], ...speaker(p, size, st) }, level: measured && drivers ? 'specs' : 'basic' }
  }
  if (p.category === 'subwoofer') {
    const r = subwoofer(p, size, st)
    return { recipe: { ...r, finishes: r.finishes ?? [look] }, level: measured ? 'specs' : 'basic' }
  }
  if (p.category === 'tv' || p.category === 'screen') return { recipe: display(p, size), level: 'specs' }
  if (p.category === 'soundbar') {
    const [W, H, D] = size
    return {
      recipe: { size, finishes: [{ name: 'Black', cab: 'satin-black' }], bodies: [{ k: 'box', r: Math.min(0.5, H * 0.2) }], parts: [{ k: 'grille', at: [[0, H / 2]], w: W - 0.6, h: H * 0.86, t: 0.12, r: 0.4, m: 'black-perf' }, { k: 'grille', f: 'top', at: [[0, D * 0.05]], w: W * 0.8, h: D * 0.6, t: 0.05, m: 'black-perf' }] },
      level: measured ? 'specs' : 'basic',
    }
  }
  return { recipe: electronics(p, size), level: measured ? 'specs' : 'basic' }
}

/** Closest drawn product of the same line and kind, by shape. */
export function siblingOf(p: ModelProduct, drawn: ModelProduct[], size: [number, number, number], sizes: (slug: string) => [number, number, number]): string | null {
  if (!p.family) return null
  let best: { slug: string; miss: number } | null = null
  for (const q of drawn) {
    if (q.family !== p.family || q.brand !== p.brand || q.category !== p.category || q.specs.role !== p.specs.role) continue
    const s = sizes(q.slug)
    // Same proportions stretch cleanly; a tower with more woofers doesn't, and its spec sheet draws it better.
    const miss = Math.abs(Math.log(size[0] / s[0])) + Math.abs(Math.log(size[1] / s[1])) + Math.abs(Math.log(size[0] / size[1] / (s[0] / s[1])))
    const wa = parseDrivers(p.specs.drivers).woofers.length, wb = parseDrivers(q.specs.drivers).woofers.length
    if (wa && wb && wa !== wb) continue
    if (miss < (best?.miss ?? 0.75)) best = { slug: q.slug, miss }
  }
  return best?.slug ?? null
}
