/**
 * Pure build-list logic: which slots a layout shows, line pricing, key spec
 * chips. No React, no Convex client, so it is unit-tested in model.test.ts.
 */
import type { FunctionReturnType } from 'convex/server'
import type { api } from '@/convex/_generated/api'
import type { Doc, Id } from '@/convex/_generated/dataModel'
import { CATEGORY_BY_KEY, sentenceCase } from '@/lib/catalog/categories'
import { projectorResolution } from '@/lib/catalog/display'
import { builtInHeightLines, builtInHeights, neededSlotQty, parseLayout } from '@/lib/catalog/layout'
import { lineCost } from '@/lib/build/cost'
import { SLOTS, type Category, type Slot, type SoldAs } from '@/lib/catalog/types'

/** A product row as the build queries return it (convex/products.ts `vLeanProduct`). */
export type LeanProduct = NonNullable<FunctionReturnType<typeof api.products.getMany>[number]>

/** `finish` is the chosen finish's name; unset means the default (lib/catalog/finish.ts). */
export type BuildLine = { slot: Slot; qty: number; product: LeanProduct; finish?: string }

export type BuildWithLines = Doc<'builds'> & { lines: BuildLine[] }

/** Layout value for a soundbar setup (see convex/buildView.ts). */
export const SOUNDBAR_LAYOUT = 'soundbar'

/** Layouts in the selector, smallest to largest, then the soundbar setup. */
export const LAYOUT_OPTIONS = [
  '2.0',
  '2.1',
  '3.1',
  '5.1',
  '5.1.2',
  '5.1.4',
  '7.1',
  '7.1.2',
  '7.1.4',
  '7.2.4',
  '9.2.4',
  '9.4.6',
  SOUNDBAR_LAYOUT,
] as const

export function layoutLabel(layout: string): string {
  return layout === SOUNDBAR_LAYOUT ? 'Soundbar setup' : layout
}

/** One short line describing a layout: "5 ear-level, 1 sub, 2 heights". */
export function layoutDescription(layout: string): string {
  if (layout === SOUNDBAR_LAYOUT) return 'Soundbar, optional sub'
  const p = parseLayout(layout)
  if (p === null) return ''
  const parts = [`${p.bed} ${p.heights > 0 ? 'around you' : 'speakers'}`]
  if (p.heights > 0) parts.push(`${p.heights} overhead`)
  parts.push(p.subs === 0 ? 'no subwoofer' : p.subs === 1 ? '1 subwoofer' : `${p.subs} subwoofers`)
  return parts.join(', ')
}

/** Join a build's items with their product rows; items whose product is gone are dropped. */
export function joinLines(build: Doc<'builds'>, products: readonly LeanProduct[]): BuildLine[] {
  const byId = new Map<Id<'products'>, LeanProduct>(products.map((p) => [p._id, p]))
  const lines: BuildLine[] = []
  for (const item of build.items) {
    const product = byId.get(item.productId)
    if (product) lines.push({ slot: item.slot, qty: item.qty, product, ...(item.finish ? { finish: item.finish } : {}) })
  }
  return lines
}

// ---------------------------------------------------------------------------
// Prices
// ---------------------------------------------------------------------------

export function soldAsOf(product: Pick<LeanProduct, 'category' | 'specs'>): SoldAs | undefined {
  if (product.category !== 'speaker') return undefined
  const s = (product.specs as { soldAs?: unknown }).soldAs
  return s === 'pair' || s === 'single' ? s : undefined
}

export type Totals = { total: number; priced: number; unpriced: number; parts: number }

/** Sum of priced lines. `parts` counts line items (a speaker pair or a sub is one). */
export function totalsOf(lines: readonly BuildLine[]): Totals {
  let total = 0
  let priced = 0
  let unpriced = 0
  for (const line of lines) {
    // One pricing rule for the whole app: the same lineCost summarizeBuild uses.
    const p = lineCost(line)
    if (p === null) unpriced++
    else {
      total += p
      priced++
    }
  }
  return { total, priced, unpriced, parts: lines.length }
}

// ---------------------------------------------------------------------------
// Slots for a layout
// ---------------------------------------------------------------------------

export type SlotRow = {
  slot: Slot
  /** Speakers (or subs) still to choose for the layout; 0 when it doesn't set a count. */
  target: number
  /** Heights: how many the up-firing drivers built into the ear-level speakers cover (not in `target`). */
  builtIn: number
  /** Heights: every one is built in, so an empty slot is done, not missing. */
  covered: boolean
  /** Part of the layout (shown even when empty). False: optional, lives under "Add more" until filled. */
  required: boolean
  /** The slot holds parts but the layout doesn't use it (heights in a 5.1). */
  unused: boolean
  lines: BuildLine[]
}

const SPEAKER_SLOTS = ['front', 'center', 'surround', 'rear', 'height'] as const

export function isProjector(line: BuildLine | undefined): boolean {
  return line?.product.category === 'projector'
}

/**
 * The rows the build list shows for a layout, in list order, plus the
 * optional slots that can be added. A slot that holds parts always shows.
 */
export function slotRows(layout: string, lines: readonly BuildLine[]): { rows: SlotRow[]; addable: Slot[] } {
  const bySlot = new Map<Slot, BuildLine[]>()
  for (const line of lines) bySlot.set(line.slot, [...(bySlot.get(line.slot) ?? []), line])
  const has = (s: Slot) => (bySlot.get(s)?.length ?? 0) > 0
  const display = bySlot.get('display')?.[0]
  const soundbar = layout === SOUNDBAR_LAYOUT
  const parsed = soundbar ? null : parseLayout(layout)
  const qty = parsed ? neededSlotQty(parsed, lines) : null
  const heights = parsed?.heights ?? 0
  const builtIn = Math.min(builtInHeights(lines), heights)

  const plan = new Map<Slot, { target: number; required: boolean }>()
  plan.set('display', { target: 1, required: true })
  plan.set('screen', { target: 1, required: isProjector(display) })
  if (soundbar) {
    plan.set('soundbar', { target: 1, required: true })
    plan.set('subwoofer', { target: 1, required: false })
  } else {
    plan.set('receiver', { target: 1, required: true })
    plan.set('amplifier', { target: 1, required: false })
    for (const s of SPEAKER_SLOTS) {
      const n = qty ? Math.min(qty[s], SLOTS[s].maxQty) : 0
      if (n > 0 || (s === 'height' && heights > 0)) plan.set(s, { target: n, required: true })
    }
    const subs = qty?.subwoofer ?? 0
    plan.set('subwoofer', { target: subs, required: subs > 0 })
  }
  plan.set('source', { target: 0, required: true })

  const rows: SlotRow[] = []
  const addable: Slot[] = []
  for (const meta of Object.values(SLOTS)) {
    const s = meta.key
    const p = plan.get(s)
    const filled = has(s)
    if (!p && !filled) continue
    if (p && !p.required && !filled) {
      // A screen only goes with a projector: offer it while the display is open or a projector.
      if (s !== 'screen' || !display) addable.push(s)
      continue
    }
    rows.push({
      slot: s,
      target: p?.target ?? 0,
      builtIn: s === 'height' ? builtIn : 0,
      covered: s === 'height' && builtIn > 0 && p?.target === 0,
      required: p?.required ?? false,
      unused: !p,
      lines: bySlot.get(s) ?? [],
    })
  }
  return { rows, addable }
}

/** The layout still needs a part here. */
export function isMissing(row: SlotRow): boolean {
  return row.lines.length === 0 && !row.unused && !row.covered
}

/** Names of the speakers with up-firing drivers built in: "Klipsch RP-8263FA". */
export function builtInHeightNames(lines: readonly BuildLine[]): string {
  return [...new Set(builtInHeightLines(lines).map((l) => l.product.name))].join(' and ')
}

// ---------------------------------------------------------------------------
// Links
// ---------------------------------------------------------------------------

/** Categories to offer for an empty slot, most common first. */
export function slotCategories(slot: Slot): Category[] {
  return [...SLOTS[slot].categories]
}

export function chooseHref(slot: Slot, category: Category = SLOTS[slot].categories[0]!): string {
  const base = `/products/${CATEGORY_BY_KEY[category].slug}?slot=${slot}`
  // Speaker slots open on the speaker types that fit them (center opens on centers, not towers).
  const roles = category === 'speaker' ? SLOTS[slot].speakerRoles : undefined
  return roles?.length ? `${base}&role=${roles.join(',')}` : base
}

/** "Choose a center speaker", "Choose surrounds". */
export function chooseLabel(slot: Slot, category?: Category): string {
  switch (slot) {
    case 'display':
      return category === 'projector' ? 'Choose a projector' : 'Choose a TV'
    case 'screen':
      return 'Choose a screen'
    case 'receiver':
      return 'Choose a receiver'
    case 'amplifier':
      return 'Choose an amplifier'
    case 'front':
      return 'Choose front speakers'
    case 'center':
      return 'Choose a center speaker'
    case 'surround':
      return 'Choose surrounds'
    case 'rear':
      return 'Choose rear surrounds'
    case 'height':
      return 'Choose height speakers'
    case 'subwoofer':
      return 'Choose a subwoofer'
    case 'soundbar':
      return 'Choose a soundbar'
    case 'source':
      return 'Choose a source'
  }
}

// ---------------------------------------------------------------------------
// Key specs
// ---------------------------------------------------------------------------

export type SpecChip = { value: string | number; unit?: string }

const ROLE_LABEL: Record<string, string> = {
  tower: 'Tower',
  bookshelf: 'Bookshelf',
  center: 'Center',
  surround: 'Surround',
  height: 'Height',
  'in-ceiling': 'In-ceiling',
  'in-wall': 'In-wall',
  'atmos-module': 'Atmos module',
  'satellite-pack': 'Satellite pack',
}

const num = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null)
const str = (x: unknown): string | null => (typeof x === 'string' && x.length > 0 ? x : null)

/** Up to three specs that identify a part at a glance. */
export function keySpecs(product: Pick<LeanProduct, 'category' | 'specs'>): SpecChip[] {
  const s = product.specs as Record<string, unknown>
  const out: (SpecChip | null)[] = []
  const n = (v: unknown, unit?: string): SpecChip | null => {
    const x = num(v)
    return x === null ? null : { value: x, unit }
  }
  const t = (v: unknown): SpecChip | null => {
    const x = str(v)
    return x === null ? null : { value: x }
  }
  switch (product.category) {
    case 'tv':
      out.push(n(s.sizeIn, '"'), t(s.panel), n(s.refreshHz, 'Hz'))
      break
    case 'projector': {
      const lo = num(s.throwRatioMin)
      const hi = num(s.throwRatioMax)
      const throwChip: SpecChip | null =
        s.ust === true ? { value: 'UST' } : lo === null ? null : { value: hi !== null && hi !== lo ? `${lo}–${hi}` : lo, unit: ':1' }
      out.push(t(projectorResolution(s)), n(s.lumens, 'lm'), throwChip)
      break
    }
    case 'screen':
      out.push(n(s.diagonalIn, '"'), t(s.aspect), t(typeof s.material === 'string' ? sentenceCase(s.material) : null))
      break
    case 'receiver': {
      const amp = num(s.amplifiedChannels)
      const proc = num(s.processingChannels)
      out.push(
        s.kind === 'Processor' ? { value: proc ?? 0, unit: 'ch processing' } : amp === null ? null : { value: amp, unit: 'ch' },
        n(s.wattsPerChannel, 'W'),
        t(s.roomCorrection)
      )
      break
    }
    case 'amplifier':
      out.push(n(s.channels, 'ch'), n(s.wattsPerChannel8, 'W @ 8Ω'), s.class ? { value: `Class ${String(s.class)}` } : null)
      break
    case 'speaker':
      out.push(
        str(s.role) ? { value: ROLE_LABEL[s.role as string] ?? String(s.role) } : null,
        n(s.impedanceOhms, 'Ω'),
        n(s.sensitivityDb, 'dB')
      )
      break
    case 'subwoofer': {
      const d = num(s.driverIn)
      const count = num(s.driverCount) ?? 1
      out.push(d === null ? null : { value: count > 1 ? `${count}× ${d}` : d, unit: '"' }, n(s.ampWattsRms, 'W'), t(s.enclosure))
      break
    }
    case 'soundbar':
      out.push(t(s.channels), s.atmos === true ? { value: 'Atmos' } : null, s.subIncluded === true ? { value: 'Sub included' } : null)
      break
    case 'source':
      out.push(t(s.kind), t(s.maxResolution), s.needsHdmi21 === true ? { value: '4K120' } : null)
      break
  }
  return out.filter((c): c is SpecChip => c !== null).slice(0, 3)
}

// ---------------------------------------------------------------------------
// Power
// ---------------------------------------------------------------------------

export type PowerSummary = {
  /** Receiver (or amplifier) watts per channel at 8 ohms. */
  ampWatts: number | null
  ampSource: 'receiver' | 'amplifier' | null
  /** Narrowest recommended range across the chosen speakers (highest min, lowest max). */
  speakerMinW: number | null
  speakerMaxW: number | null
  /** Lowest nominal impedance among the speakers. */
  minSpeakerOhms: number | null
  receiverMinOhms: number | null
  subOutputs: number | null
  subCount: number
}

export function powerSummary(lines: readonly BuildLine[]): PowerSummary {
  const receiver = lines.find((l) => l.slot === 'receiver')?.product
  const amp = lines.find((l) => l.slot === 'amplifier')?.product
  const rs = (receiver?.specs ?? {}) as Record<string, unknown>
  const ampSpecs = (amp?.specs ?? {}) as Record<string, unknown>
  const ampW = num(ampSpecs.wattsPerChannel8)
  const recW = num(rs.wattsPerChannel)
  let speakerMinW: number | null = null
  let speakerMaxW: number | null = null
  let minSpeakerOhms: number | null = null
  for (const l of lines) {
    if (l.product.category !== 'speaker') continue
    const s = l.product.specs as Record<string, unknown>
    const lo = num(s.powerMinW)
    const hi = num(s.powerMaxW)
    const ohms = num(s.impedanceOhms)
    if (lo !== null) speakerMinW = speakerMinW === null ? lo : Math.max(speakerMinW, lo)
    if (hi !== null) speakerMaxW = speakerMaxW === null ? hi : Math.min(speakerMaxW, hi)
    if (ohms !== null) minSpeakerOhms = minSpeakerOhms === null ? ohms : Math.min(minSpeakerOhms, ohms)
  }
  return {
    ampWatts: ampW ?? recW,
    ampSource: ampW !== null ? 'amplifier' : recW !== null ? 'receiver' : null,
    speakerMinW,
    speakerMaxW,
    minSpeakerOhms,
    receiverMinOhms: num(rs.minImpedanceOhms),
    subOutputs: receiver ? num(rs.subOutputs) : null,
    subCount: lines.filter((l) => l.slot === 'subwoofer').reduce((n, l) => n + l.qty, 0),
  }
}

// ---------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------

/** Builds.ts caps names at 80 characters. */
const MAX_BUILD_NAME = 80

/** The name a duplicated or cloned build gets: "Copy of Living room 7.2.4" (never "Copy of Copy of"). */
export function copyName(name: string): string {
  const base = name.trim().replace(/\s+/g, ' ').replace(/^(Copy of )+/i, '') || 'Untitled build'
  return `Copy of ${base}`.slice(0, MAX_BUILD_NAME).trim()
}
