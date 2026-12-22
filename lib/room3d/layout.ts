/**
 * Where everything in a build goes in the 3D room: which speaker stands on the floor, on a stand, on the
 * wall, in the ceiling or on top of another speaker, and the furniture that takes. Pure.
 *
 * Inches. x runs across the display wall from its middle, y is up, z runs from the display wall (0) into
 * the room. Things face +z before `turn` (degrees, positive toward +x).
 */
import type { Plan } from '../planner/plan'
import type { PlacedSpeaker, SpeakerId } from '../planner/placement'
import { hasBuiltInHeight } from '../catalog/layout'
import type { Slot } from '../catalog/types'
import type { Finish, Recipe } from './recipe'
import { fromSpecs, type ModelProduct } from './resolve'

export type RoomLine = {
  slot: Slot
  qty: number
  slug: string
  name: string
  category: string
  specs: Record<string, unknown>
  recipe: Recipe
  finish?: string
}

export type Placed = {
  slot: Slot
  /** Null for a part the build doesn't have yet: drawn plain. */
  slug: string | null
  name: string
  recipe: Recipe
  finish?: Finish
  x: number
  y: number
  z: number
  turn: number
  /** Leans the face down (ceiling mounts), degrees. Then x, y, z is the middle, or at 90 the middle of the face. */
  pitch?: number
  /** Hangs from the ceiling on a pole. */
  hung?: boolean
}

export type Stand = { x: number; /** The floor under it: a riser's top, or 0. */ y: number; z: number; turn: number; h: number; w: number; d: number }
export type Scene = {
  /** Room size: across, up, deep. */
  room: { w: number; h: number; d: number }
  parts: Placed[]
  stands: Stand[]
  console: { w: number; h: number; d: number; z: number; /** Shelf height and clear height above it. */ shelf: number; clear: number } | null
  seats: { x: number; z: number; floor: number; first: boolean; last: boolean }[]
  /** Risers for the rows behind the first. */
  risers: { z: number; h: number }[]
  /** The picture: its middle and size, for the glow and the projector's beam. */
  picture: { y: number; w: number; h: number; z: number }
  beam: { x: number; y: number; z: number } | null
  eye: { x: number; y: number; z: number }
}

const IN = 12
const EAR = 40
const GHOST: Finish = { name: 'Not picked yet', cab: '#d5d6dd satin', baffle: '$cab', cone: '#b4b6c0 satin', ring: '#c4c6cf satin', trim: '#c4c6cf satin', grille: '#c0c2cb satin' }

/** Photo research and drawings can write one finish two ways: "Satin Black", "satin-black". */
const fold = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const role = (l: { specs: Record<string, unknown> } | undefined) => String(l?.specs.role ?? '')
const GROUP_SLOT: Record<PlacedSpeaker['group'], Slot | null> = { front: 'front', center: 'center', wide: null, surround: 'surround', rear: 'rear', height: 'height' }
const SLOT_WORDS: Partial<Record<Slot, string>> = { display: 'TV', screen: 'Screen', receiver: 'Receiver', front: 'Front speakers', center: 'Center speaker', surround: 'Surrounds', rear: 'Rear surrounds', height: 'Height speakers', subwoofer: 'Subwoofer' }

const ghostProduct = (category: string, specs: Record<string, unknown>): ModelProduct => ({ slug: '', category, brand: '', name: '', specs })
function ghost(slot: Slot, category: string, specs: Record<string, unknown>): Pick<Placed, 'slot' | 'slug' | 'name' | 'recipe' | 'finish'> {
  return { slot, slug: null, name: SLOT_WORDS[slot] ?? 'Part', recipe: fromSpecs(ghostProduct(category, specs)).recipe, finish: category === 'tv' || category === 'screen' ? undefined : GHOST }
}

export function layoutRoom(plan: Plan, lines: RoomLine[], opts: { displayType: 'tv' | 'projector'; sizeIn: number; soundbar?: boolean }): Scene {
  const W = plan.frame.frontWidthFt * IN
  const D = plan.frame.depthFt * IN
  const H = plan.frame.heightFt * IN
  const X = (ft: number) => ft * IN - W / 2
  const parts: Placed[] = []
  const stands: Stand[] = []
  const line = (slot: Slot) => lines.find((l) => l.slot === slot)
  const from = (l: RoomLine) => ({ slot: l.slot, slug: l.slug, name: l.name, recipe: l.recipe, finish: l.recipe.finishes?.find((f) => fold(f.name) === fold(l.finish ?? '')) ?? l.recipe.finishes?.[0] })
  const seat = { x: X(plan.seating.main.x), z: plan.seating.main.y * IN }
  const toSeat = (x: number, z: number) => (Math.atan2(seat.x - x, seat.z - z) * 180) / Math.PI
  const soundbar = line('soundbar')
  const noSpeakers = Boolean(opts.soundbar)

  const risers = [...new Map(plan.seating.seats.filter((s) => s.floorFt > 0 && !s.outside).map((s) => [s.row, { z: (s.y - 3) * IN, h: s.floorFt * IN }])).values()]
  const floorAt = (z: number) => risers.reduce((m, q) => (z >= q.z ? Math.max(m, q.h) : m), 0)

  // --- picture wall -------------------------------------------------------
  const center = line('center')
  const speakers = noSpeakers ? [] : plan.speakers.speakers
  const needsCenter = speakers.some((s) => s.group === 'center')
  const centerPart = center ? from(center) : needsCenter ? ghost('center', 'speaker', { role: 'center' }) : null
  const low = soundbar?.recipe.size[1] ?? centerPart?.recipe.size[1] ?? 0
  const flushCenter = role(center) === 'in-wall'
  const gear = [line('receiver'), line('amplifier'), line('source')].filter((l) => l !== undefined)
  const tallest = Math.max(0, ...gear.map((l) => l.recipe.size[1]).filter((h) => h <= 9))
  const isTv = opts.displayType === 'tv'
  const picH = plan.screen.heightFt * IN
  const wantBottom = plan.screen.bottomFt * IN
  // The console is as tall as the gear needs, and lower when that keeps the picture at its height.
  const legs = 4
  const conH = Math.min(24, Math.max(legs + 2.2 + Math.max(tallest + 1.4, 7), Math.min(20, wantBottom - low - 3)))
  const frontPlan = speakers.find((s) => s.id === 'L')
  const frontW = line('front')?.recipe.size[0] ?? 8
  const between = frontPlan ? 2 * Math.abs(X(frontPlan.x)) - frontW * 1.3 - 10 : W - 40
  const conW = Math.max(44, Math.min(76, between))
  const conD = Math.min(19, Math.max(16, ...gear.map((l) => l.recipe.size[2] + 1.5)))
  const conZ = conD / 2 + 1.5
  const bottom = Math.min(Math.max(wantBottom, flushCenter ? 0 : conH + low + 1.6), Math.max(H - picH - 3, 0))
  const picY = bottom + picH / 2

  if (isTv) {
    const tv = line('display')
    const real = tv?.category === 'tv' && Math.abs(Number(tv.specs.sizeIn) - opts.sizeIn) < 1.5
    const p = real ? from(tv) : ghost('display', 'tv', { sizeIn: opts.sizeIn, widthIn: plan.screen.widthFt * IN + 0.7, heightIn: picH + 0.9 })
    parts.push({ ...p, x: 0, y: bottom, z: 1 + p.recipe.size[2] / 2, turn: 0 })
  } else {
    const s = line('screen')
    const real = s && Math.abs(Number(s.specs.diagonalIn) - opts.sizeIn) < 1.5
    const p = real ? from(s) : ghost('screen', 'screen', { diagonalIn: opts.sizeIn, widthIn: plan.screen.widthFt * IN, heightIn: picH })
    parts.push({ ...p, x: 0, y: Math.max(0, picY - p.recipe.size[1] / 2), z: 0.5 + p.recipe.size[2] / 2, turn: 0 })
  }

  // --- gear on the console ------------------------------------------------
  const shelf = legs + 1
  const clear = conH - shelf - 1.1
  let topRight = conW / 2 - 3
  const onTop = (l: RoomLine) => {
    const [w, , d] = l.recipe.size
    topRight -= w
    parts.push({ ...from(l), x: topRight + w / 2, y: conH, z: Math.max(conZ, d / 2 + 2), turn: 0 })
    topRight -= 2
  }
  const bay = (conW - 4) / 3
  const inBay = (l: RoomLine | undefined, k: -1 | 0 | 1) => {
    if (!l) return
    const [w, h, d] = l.recipe.size
    if (h > clear || w > bay + 1.5) return onTop(l)
    parts.push({ ...from(l), x: k * (bay + 1), y: shelf, z: conZ + (conD - d) / 2 - 0.6, turn: 0 })
  }
  inBay(line('receiver'), 0)
  inBay(line('amplifier'), -1)
  inBay(line('source'), 1)
  if (soundbar) parts.push({ ...from(soundbar), x: 0, y: conH, z: conZ + (conD - soundbar.recipe.size[2]) / 2 - 1, turn: 0 })
  if (centerPart) {
    const [, h, d] = centerPart.recipe.size
    if (flushCenter) parts.push({ ...centerPart, x: 0, y: Math.max(8, bottom - h - 3), z: -d / 2 + 0.4, turn: 0 })
    else parts.push({ ...centerPart, x: 0, y: conH, z: Math.max(d / 2 + 1, conZ + (conD - d) / 2 - 0.5), turn: 0 })
  }

  // --- speakers -----------------------------------------------------------
  /** What an up-firing module can sit on, by channel. */
  const tops = new Map<SpeakerId, { x: number; y: number; z: number; turn: number }>()
  const wallTurn = (x: number, z: number) => {
    const gaps = [z, D - z, x + W / 2, W / 2 - x]
    return [0, 180, 90, -90][gaps.indexOf(Math.min(...gaps))]!
  }
  for (const s of speakers) {
    if (s.group === 'center' || s.group === 'height') continue
    const slot = GROUP_SLOT[s.group] ?? 'surround'
    const l = s.group === 'wide' ? undefined : line(slot)
    const p = l ? from(l) : { ...ghost(slot, 'speaker', { role: 'bookshelf' }), ...(s.group === 'wide' ? { name: 'Front wides' } : {}) }
    const [w, h, d] = p.recipe.size
    const r = role(l)
    let x = X(s.x)
    let z = s.y * IN
    if (r === 'in-ceiling') {
      parts.push({ ...p, x, y: H, z, turn: 0, pitch: 90 })
      continue
    }
    if (r === 'in-wall' || r === 'surround') {
      // On or in the nearest wall, a little above the ears.
      const turn = s.group === 'front' ? 0 : wallTurn(x, z)
      const out = r === 'in-wall' ? -d / 2 + 0.4 : d / 2
      if (turn === 0) z = out
      else if (turn === 180) z = D - out
      else x = turn === 90 ? -W / 2 + out : W / 2 - out
      parts.push({ ...p, x, y: Math.min((s.group === 'front' ? EAR : EAR + 14) - h / 2, H - h - 2), z, turn })
      continue
    }
    const turn = toSeat(x, z) * (s.group === 'front' ? 0.75 : 1)
    // Clear of the walls whichever way it faces.
    const c = Math.abs(Math.cos((turn * Math.PI) / 180)), k = Math.abs(Math.sin((turn * Math.PI) / 180))
    const hx = (w * c + d * k) / 2 + 2, hz = (w * k + d * c) / 2 + (s.group === 'front' ? 3 : 2)
    x = Math.min(Math.max(x, -W / 2 + hx), W / 2 - hx)
    z = Math.min(Math.max(z, hz), D - hz)
    const floor = floorAt(z - d / 2)
    let y = floor
    if (h < 26) {
      const stand = Math.max(10, Math.round(Math.min(34, Math.max(16, EAR - h * 0.72)) - floor * 0.6))
      y = floor + stand
      stands.push({ x, y: floor, z, turn, h: stand, w, d })
    }
    parts.push({ ...p, x, y, z, turn })
    tops.set(s.id, { x, y: y + h, z, turn })
  }

  // --- heights --------------------------------------------------------------
  const heights = speakers.filter((s) => s.group === 'height')
  if (heights.length) {
    const l = line('height')
    const builtIn = (['front', 'surround', 'rear'] as const).filter((s) => { const q = line(s); return q && hasBuiltInHeight({ category: q.category, specs: q.specs }) })
    const seatsFor: [SpeakerId, SpeakerId][] = [['L', 'R'], ['Ls', 'Rs'], ['Lrs', 'Rrs']]
    const free = seatsFor.filter(([a], i) => tops.has(a) && !builtIn.includes((['front', 'surround', 'rear'] as const)[i]!))
    let left = Math.max(0, heights.length - builtIn.length * 2)
    if (l) left = Math.min(left, l.qty)
    if (role(l) === 'atmos-module' && l) {
      for (const pair of free) {
        if (left <= 0) break
        for (const id of pair) {
          const t = tops.get(id)
          if (t) parts.push({ ...from(l), ...t })
        }
        left -= 2
      }
    } else {
      // Front pairs already covered by towers that fire upward leave the rear spots.
      const spots = builtIn.length ? heights.slice(-left || heights.length) : heights.slice(0, left || heights.length)
      const p = l ? from(l) : ghost('height', 'speaker', { role: 'in-ceiling' })
      const flush = !l || role(l) === 'in-ceiling' || role(l) === 'in-wall'
      if (left > 0)
        for (const s of spots) {
          const x = X(s.x), z = s.y * IN
          const flat = Math.hypot(seat.x - x, seat.z - z)
          const pitch = flush ? 90 : Math.min(70, Math.max(25, (Math.atan2(H - EAR, flat) * 180) / Math.PI))
          const a = (pitch * Math.PI) / 180
          const [, h, d] = p.recipe.size
          parts.push({ ...p, x, y: flush ? H : H - (h * Math.cos(a) + d * Math.sin(a)) / 2 - 1.5, z, turn: flush ? 0 : toSeat(x, z), pitch })
        }
    }
  }

  // --- subwoofers -----------------------------------------------------------
  const sub = line('subwoofer')
  const subCount = sub ? sub.qty : noSpeakers ? 0 : plan.subs.subs.length
  if (subCount > 0) {
    const p = sub ? from(sub) : ghost('subwoofer', 'subwoofer', { driverIn: 12 })
    const [w, , d] = p.recipe.size
    const spots = subCount === plan.subs.subs.length ? plan.subs.subs : Array.from({ length: subCount }, (_, i) => plan.subs.subs[i] ?? { x: ((i % 2 ? 0.75 : 0.25) * W) / IN, y: 0.75, where: '' })
    const busy: { x: number; hw: number }[] = [{ x: 0, hw: conW / 2 }]
    for (const q of parts) if ((q.slot === 'front' || q.slot === 'surround') && q.z < 40) busy.push({ x: q.x, hw: q.recipe.size[0] * 0.75 })
    for (const s of spots) {
      let x = X(s.x)
      const y0 = s.y * IN
      if (y0 < 24) {
        // Along the front wall: the nearest gap wide enough.
        const fits = (v: number) => Math.abs(v) + w / 2 + 2 <= W / 2 && busy.every((b) => Math.abs(b.x - v) >= b.hw + w / 2 + 2)
        let best: number | null = null
        for (let step = 0; step <= W && best === null; step += 1) for (const v of [x + step, x - step]) if (best === null && fits(v)) best = v
        x = best ?? Math.sign(x || 1) * (W / 2 - w / 2 - 2)
        busy.push({ x, hw: w / 2 })
        parts.push({ ...p, x, y: 0, z: d / 2 + 4, turn: 0 })
      } else {
        const turn = wallTurn(x, y0)
        const z = turn === 180 ? D - d / 2 - 4 : y0
        parts.push({ ...p, x: turn === 90 ? -W / 2 + d / 2 + 4 : turn === -90 ? W / 2 - d / 2 - 4 : x, y: floorAt(z), z, turn })
      }
    }
  }

  // --- seats ------------------------------------------------------------------
  const seats = plan.seating.seats.filter((s) => !s.outside).map((s, _, all) => {
    const row = all.filter((o) => o.row === s.row)
    return { x: X(s.x), z: s.y * IN, floor: s.floorFt * IN, first: s === row[0], last: s === row.at(-1) }
  })

  // --- projector ----------------------------------------------------------------
  let beam: Scene['beam'] = null
  const projector = line('display')
  if (!isTv && projector?.category === 'projector') {
    const p = from(projector)
    const [, h, d] = p.recipe.size
    if (projector.specs.ust === true) {
      parts.push({ ...p, x: 0, y: conH + low + 0.2, z: conZ, turn: 180 })
    } else {
      const fit = plan.projector
      const throwIn = Math.min((fit?.suggestedFt ?? plan.frame.depthFt * 0.7) * IN, D - d - 4)
      const z = Math.max(throwIn, 40) + d / 2
      const y = Math.min(bottom + picH + 2, H - h - 8)
      parts.push({ ...p, x: 0, y, z, turn: 180, hung: true })
      beam = { x: 0, y: y + h / 2, z: z - d / 2 }
    }
  }

  return {
    room: { w: W, h: H, d: D },
    parts,
    stands,
    console: { w: conW, h: conH, d: conD, z: conZ, shelf, clear },
    seats,
    risers,
    picture: { y: picY, w: plan.screen.widthFt * IN, h: picH, z: 3 },
    beam,
    eye: { x: seat.x, y: EAR + 4, z: seat.z },
  }
}
