/**
 * Pure browse logic: the product row type, prices, the filter state that lives in the URL, and
 * filtering, facet counts and sorting. No React here so it can be unit tested.
 *
 * URL format (shareable, readable):
 *   q=klipsch             text filter over brand, model and name
 *   sort=price | -price   column id, "-" prefix for descending
 *   compat=1              only parts compatible with my build
 *   brand=SVS,Klipsch     enum facet: comma separated (values are URI encoded per item)
 *   price=200-900         range facet: "min-max", either side may be empty ("200-", "-900")
 *   priceNull=1           with a range set, also keep rows that have no value for it
 *   earc=1                boolean facet
 *   avail=priced|unpriced only parts with a retailer price, or only parts without one (older models)
 */
import type { FunctionReturnType } from 'convex/server'
import type { api } from '@/convex/_generated/api'
import {
  columnsFor,
  facetsFor,
  getField,
  type Category,
  type Column,
  type EnumFacet,
  type Facet,
  type RangeFacet,
} from '@/lib/catalog'

/** A product row as `products.listByCategory` returns it. */
export type LeanProduct = FunctionReturnType<typeof api.products.listByCategory>[number]

// ---------------------------------------------------------------------------
// Prices
// ---------------------------------------------------------------------------

/** The price we show and sort by: best retailer price, else MSRP, else null. */
export function displayPrice(p: Pick<LeanProduct, 'bestPrice' | 'msrp'>): number | null {
  return p.bestPrice ?? p.msrp ?? null
}

/**
 * The price per speaker: a pair's price halved, so "each" and "pair" products sort and filter on
 * one scale. Other categories: the display price.
 */
export function unitPrice(p: Pick<LeanProduct, 'bestPrice' | 'msrp' | 'category' | 'specs'>): number | null {
  const price = displayPrice(p)
  return price !== null && priceUnit(p) === 'pair' ? price / 2 : price
}

/** Speakers: "pair" or "each" next to the price. Other categories: none. */
export function priceUnit(p: Pick<LeanProduct, 'category' | 'specs'>): 'pair' | 'each' | null {
  if (p.category !== 'speaker') return null
  return p.specs.soldAs === 'pair' ? 'pair' : 'each'
}

// ---------------------------------------------------------------------------
// Filter state
// ---------------------------------------------------------------------------

/** `nulls`: with a bound set, also keep rows that have no value for the field (off by default). */
export type RangeValue = { min: number | null; max: number | null; nulls?: boolean }

/** URL key for a range facet's "include rows without data" flag. */
export function nullKey(facetId: string): string {
  return `${facetId}Null`
}

export type SortState = { id: string; dir: 'asc' | 'desc' }

/** Price availability: every part, parts a retailer sells now, or parts without a sourced price. */
export type Avail = 'all' | 'priced' | 'unpriced'

/** Whether a retailer price was sourced. MSRP alone does not count: it is the list price, not an offer. */
export function isPriced(p: Pick<LeanProduct, 'bestPrice' | 'priceCount'>): boolean {
  return p.priceCount > 0 && p.bestPrice !== null
}

export function availMatch(p: Pick<LeanProduct, 'bestPrice' | 'priceCount'>, avail: Avail): boolean {
  if (avail === 'all') return true
  return avail === 'priced' ? isPriced(p) : !isPriced(p)
}

export type BrowseState = {
  q: string
  sort: SortState | null
  compat: boolean
  avail: Avail
  enums: Record<string, string[]>
  ranges: Record<string, RangeValue>
  bools: Record<string, boolean>
}

export const EMPTY_STATE: BrowseState = { q: '', sort: null, compat: false, avail: 'all', enums: {}, ranges: {}, bools: {} }

const RESERVED = new Set(['q', 'sort', 'compat', 'avail'])

function parseNum(s: string): number | null {
  if (s.trim() === '') return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

/** Read the browse state for a category from URL search params. Unknown keys are ignored. */
export function parseState(category: Category, params: URLSearchParams): BrowseState {
  const facets = facetsFor(category)
  const availRaw = params.get('avail')
  const state: BrowseState = {
    q: params.get('q') ?? '',
    sort: null,
    compat: params.get('compat') === '1',
    avail: availRaw === 'priced' || availRaw === 'unpriced' ? availRaw : 'all',
    enums: {},
    ranges: {},
    bools: {},
  }

  const sortRaw = params.get('sort')
  if (sortRaw) {
    const desc = sortRaw.startsWith('-')
    const id = desc ? sortRaw.slice(1) : sortRaw
    if (sortableColumns(category).some((c) => c.id === id)) state.sort = { id, dir: desc ? 'desc' : 'asc' }
  }

  for (const f of facets) {
    if (RESERVED.has(f.id)) continue
    const raw = params.get(f.id)
    if (raw === null || raw === '') continue
    if (f.kind === 'enum') {
      const values = raw
        .split(',')
        .map((v) => {
          try {
            return decodeURIComponent(v)
          } catch {
            return v
          }
        })
        .filter((v) => v !== '')
      if (values.length) state.enums[f.id] = [...new Set(values)]
    } else if (f.kind === 'range') {
      const i = raw.indexOf('-')
      const min = i === -1 ? parseNum(raw) : parseNum(raw.slice(0, i))
      const max = i === -1 ? null : parseNum(raw.slice(i + 1))
      if (min !== null || max !== null) {
        state.ranges[f.id] = params.get(nullKey(f.id)) === '1' ? { min, max, nulls: true } : { min, max }
      }
    } else if (raw === '1') {
      state.bools[f.id] = true
    }
  }
  return state
}

/** Whether a URL key is one the browse state owns (text, sort, compat or a facet). */
export function isStateKey(category: Category, key: string): boolean {
  return RESERVED.has(key) || facetsFor(category).some((f) => f.id === key || (f.kind === 'range' && nullKey(f.id) === key))
}

/**
 * Serialize a browse state to a query string (without "?"), in a stable key order. Keys in
 * `passthrough` that the state doesn't own (such as the build page's `slot` hint) are kept as is,
 * so changing a filter never drops them.
 */
export function serializeState(category: Category, state: BrowseState, passthrough?: URLSearchParams): string {
  const parts: string[] = []
  if (passthrough) {
    for (const [k, v] of passthrough) {
      if (!isStateKey(category, k)) parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    }
  }
  const q = state.q.trim()
  if (q) parts.push(`q=${encodeURIComponent(q)}`)
  for (const f of facetsFor(category)) {
    if (f.kind === 'enum') {
      const values = state.enums[f.id]
      if (values?.length) parts.push(`${f.id}=${values.map((v) => encodeURIComponent(v).replace(/%2C/gi, '%252C')).join(',')}`)
    } else if (f.kind === 'range') {
      const r = state.ranges[f.id]
      if (r && (r.min !== null || r.max !== null)) {
        parts.push(`${f.id}=${r.min ?? ''}-${r.max ?? ''}`)
        if (r.nulls) parts.push(`${nullKey(f.id)}=1`)
      }
    } else if (state.bools[f.id]) {
      parts.push(`${f.id}=1`)
    }
  }
  if (state.compat) parts.push('compat=1')
  if (state.avail !== 'all') parts.push(`avail=${state.avail}`)
  if (state.sort) parts.push(`sort=${state.sort.dir === 'desc' ? '-' : ''}${state.sort.id}`)
  return parts.join('&')
}

/** Number of active filters (text, compat and each facet), for badges and "Clear all". */
export function activeFilterCount(state: BrowseState): number {
  return (
    (state.q.trim() ? 1 : 0) +
    (state.compat ? 1 : 0) +
    (state.avail !== 'all' ? 1 : 0) +
    Object.values(state.enums).filter((v) => v.length > 0).length +
    Object.values(state.ranges).filter((r) => r.min !== null || r.max !== null).length +
    Object.values(state.bools).filter(Boolean).length
  )
}

export function clearFilters(state: BrowseState): BrowseState {
  return { ...EMPTY_STATE, sort: state.sort }
}

// ---------------------------------------------------------------------------
// Field values
// ---------------------------------------------------------------------------

/** Value of a field for filtering and sorting; price reads the display price. */
export function fieldValue(p: LeanProduct, key: string): unknown {
  if (key === 'bestPrice') return unitPrice(p)
  return getField(p, key)
}

function numberOf(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

/** Rows with no value for a range facet's field (what an active range hides unless included). */
export function countMissing(rows: readonly LeanProduct[], facet: RangeFacet): number {
  let n = 0
  for (const r of rows) if (numberOf(fieldValue(r, facet.key)) === null) n++
  return n
}

/** Bounds of a range facet across rows (null when no row has a value). */
export function rangeBounds(rows: readonly LeanProduct[], facet: RangeFacet): RangeValue {
  let min = Infinity
  let max = -Infinity
  for (const r of rows) {
    const n = numberOf(fieldValue(r, facet.key))
    if (n === null) continue
    if (n < min) min = n
    if (n > max) max = n
  }
  if (min === Infinity) return { min: null, max: null }
  // Snap outward to the facet's step so handles land on round numbers.
  const step = facet.step
  return { min: Math.floor(min / step + 1e-9) * step, max: Math.ceil(max / step - 1e-9) * step }
}

// ---------------------------------------------------------------------------
// Filtering
// ---------------------------------------------------------------------------

function textMatch(p: LeanProduct, q: string): boolean {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const hay = `${p.brand} ${p.model} ${p.name} ${p.family ?? ''}`.toLowerCase()
  return words.every((w) => hay.includes(w))
}

function facetMatch(p: LeanProduct, facet: Facet, state: BrowseState): boolean {
  const v = fieldValue(p, facet.key)
  if (facet.kind === 'enum') {
    const selected = state.enums[facet.id]
    if (!selected?.length) return true
    if (Array.isArray(v)) return v.some((x) => selected.includes(String(x)))
    return v != null && selected.includes(String(v))
  }
  if (facet.kind === 'range') {
    const r = state.ranges[facet.id]
    if (!r || (r.min === null && r.max === null)) return true
    const n = numberOf(v)
    // Unknown values can't be placed in the range; the rail says how many this hides.
    if (n === null) return r.nulls === true
    // Small epsilon: decimal steps (0.05) shouldn't drop a 0.25 row at a 0.25 bound.
    if (r.min !== null && n < r.min - 1e-9) return false
    if (r.max !== null && n > r.max + 1e-9) return false
    return true
  }
  if (!state.bools[facet.id]) return true
  return v === true
}

/**
 * Rows matching the state. `skipFacet` leaves one facet out (for its own option counts), and
 * `extra` is an additional predicate (the compatibility filter).
 */
export function applyFilters(
  rows: readonly LeanProduct[],
  category: Category,
  state: BrowseState,
  opts: { skipFacet?: string; skipText?: boolean; skipAvail?: boolean; extra?: (p: LeanProduct) => boolean } = {}
): LeanProduct[] {
  const facets = facetsFor(category).filter((f) => f.id !== opts.skipFacet)
  const avail = opts.skipAvail || opts.skipFacet === 'avail' ? 'all' : state.avail
  return rows.filter(
    (p) =>
      availMatch(p, avail) &&
      (opts.skipText || textMatch(p, state.q)) &&
      facets.every((f) => facetMatch(p, f, state)) &&
      (!opts.extra || opts.extra(p))
  )
}

export type EnumOption = { value: string; label: string; count: number }

/**
 * Options of an enum facet with counts under every other active filter. Fixed options keep their
 * order; derived ones (brands, OS) sort by count then name. Selected options always show, even at 0.
 */
export function enumOptions(
  rows: readonly LeanProduct[],
  allRows: readonly LeanProduct[],
  facet: EnumFacet,
  selected: readonly string[]
): EnumOption[] {
  const counts = new Map<string, number>()
  const bump = (v: unknown, map: Map<string, number>) => {
    if (v == null || v === '') return
    const key = String(v)
    map.set(key, (map.get(key) ?? 0) + 1)
  }
  for (const r of rows) {
    const v = fieldValue(r, facet.key)
    if (Array.isArray(v)) for (const x of new Set(v)) bump(x, counts)
    else bump(v, counts)
  }
  const present = new Map<string, number>()
  for (const r of allRows) {
    const v = fieldValue(r, facet.key)
    if (Array.isArray(v)) for (const x of new Set(v)) bump(x, present)
    else bump(v, present)
  }
  const label = (v: string) => facet.optionLabels?.[v] ?? v
  let values: string[]
  if (facet.options) {
    // Fixed options the category actually has (a researched catalog may not use every enum value).
    values = facet.options.filter((o) => present.has(o) || selected.includes(o))
  } else {
    values = [...present.keys()]
    for (const s of selected) if (!values.includes(s)) values.push(s)
    values.sort((a, b) => (present.get(b) ?? 0) - (present.get(a) ?? 0) || a.localeCompare(b))
  }
  return values.map((v) => ({ value: v, label: label(v), count: counts.get(v) ?? 0 }))
}

/** How many rows a boolean facet would leave if switched on, under the other filters. */
export function booleanCount(rows: readonly LeanProduct[], key: string): number {
  return rows.filter((r) => fieldValue(r, key) === true).length
}

// ---------------------------------------------------------------------------
// Sorting
// ---------------------------------------------------------------------------

export function sortableColumns(category: Category): Column[] {
  return columnsFor(category).filter((c) => c.sortKey !== null)
}

export function sortKeyOf(col: Column): string {
  return col.sortKey ?? col.key
}

/** Direction a column sorts in on its first click: numbers high to low except price and lag-like fields. */
export function firstDir(col: Column): 'asc' | 'desc' {
  if (col.format === 'text' || col.format === 'mono' || col.id === 'name') return 'asc'
  if (col.id === 'price' || LOWER_IS_BETTER.has(sortKeyOf(col))) return 'asc'
  return 'desc'
}

/** Fields where a smaller number is the better one (used by sort defaults and compare). */
export const LOWER_IS_BETTER = new Set([
  'bestPrice',
  'specs.inputLagMs',
  'specs.freqLowHz',
  'specs.noiseDb',
  'specs.minImpedanceOhms',
])

function compareValues(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b)
  return String(a).localeCompare(String(b), 'en', { numeric: true })
}

function isEmpty(v: unknown): boolean {
  return v == null || v === '' || (Array.isArray(v) && v.length === 0)
}

/** Sort rows; empty values always go last whatever the direction. Ties break on price, then name. */
export function sortRows(rows: readonly LeanProduct[], category: Category, sort: SortState | null): LeanProduct[] {
  const col = sort ? sortableColumns(category).find((c) => c.id === sort.id) : undefined
  const key = col ? sortKeyOf(col) : 'bestPrice'
  const sign = sort?.dir === 'desc' ? -1 : 1
  const nameKey = (p: LeanProduct) => `${p.brand} ${p.name}`
  // By price, parts you can buy today come first: a list price from 2019 isn't a price to compare.
  const buyableFirst = key === 'bestPrice'
  return [...rows].sort((a, b) => {
    if (buyableFirst && isPriced(a) !== isPriced(b)) return isPriced(a) ? -1 : 1
    const va = col?.id === 'name' ? nameKey(a) : fieldValue(a, key)
    const vb = col?.id === 'name' ? nameKey(b) : fieldValue(b, key)
    const ea = isEmpty(va)
    const eb = isEmpty(vb)
    if (ea !== eb) return ea ? 1 : -1
    if (!ea) {
      const c = compareValues(va, vb)
      if (c !== 0) return c * sign
    }
    const pa = displayPrice(a)
    const pb = displayPrice(b)
    if (pa !== pb) {
      if (pa === null) return 1
      if (pb === null) return -1
      return pa - pb
    }
    return a.name.localeCompare(b.name)
  })
}

// ---------------------------------------------------------------------------
// One row per model
// ---------------------------------------------------------------------------

/** Categories sold in sizes, where a model's sizes share one row. */
const SIZE_KEY: Partial<Record<Category, string>> = { tv: 'sizeIn', screen: 'diagonalIn' }

/** A table row: one part, or every matching size of one model. `sizes` holds two or more. */
export type BrowseRow = { key: string; lead: LeanProduct; sizes: LeanProduct[] }

export function sizeOf(p: LeanProduct): number {
  return numberOf(p.specs[SIZE_KEY[p.category] ?? '']) ?? 0
}

/** Collapse sizes of a model into the place of its first match in the sorted rows. */
export function groupRows(rows: readonly LeanProduct[], category: Category): BrowseRow[] {
  if (!SIZE_KEY[category]) return rows.map((p) => ({ key: p._id, lead: p, sizes: [] }))
  const byFamily = new Map<string, BrowseRow>()
  const out: BrowseRow[] = []
  for (const p of rows) {
    const hit = p.family ? byFamily.get(p.family) : undefined
    if (hit) {
      if (hit.sizes.length === 0) hit.sizes.push(hit.lead)
      hit.sizes.push(p)
      continue
    }
    const row: BrowseRow = { key: p.family ?? p._id, lead: p, sizes: [] }
    if (p.family) byFamily.set(p.family, row)
    out.push(row)
  }
  for (const r of out) r.sizes.sort((a, b) => sizeOf(a) - sizeOf(b) || a.name.localeCompare(b.name))
  return out
}

/** The name without its size: "LG C5 OLED 65\"" is "LG C5 OLED" on a row that lists sizes. */
export function modelName(name: string): string {
  return name.replace(/[\s,]+\d{2,3}(\.\d+)?\s*("|”|″|-inch|in\b)/i, '').trim() || name
}

// ---------------------------------------------------------------------------
// No-results help
// ---------------------------------------------------------------------------

export type Loosen = { id: string; label: string; count: number }

/**
 * For an empty result: each active filter, and how many rows removing just that filter would
 * bring back, best first. The UI names the top one ("Remove Brand: SVS to see 12 parts").
 */
export function loosenSuggestions(
  rows: readonly LeanProduct[],
  category: Category,
  state: BrowseState,
  compatOk: ((p: LeanProduct) => boolean) | null
): Loosen[] {
  const out: Loosen[] = []
  const extra = state.compat && compatOk ? compatOk : undefined
  if (state.q.trim()) {
    out.push({ id: 'q', label: `Search "${state.q.trim()}"`, count: applyFilters(rows, category, state, { skipText: true, extra }).length })
  }
  if (state.avail !== 'all') {
    out.push({
      id: 'avail',
      label: state.avail === 'priced' ? 'Priced only' : 'Unpriced only',
      count: applyFilters(rows, category, state, { skipAvail: true, extra }).length,
    })
  }
  if (state.compat && compatOk) {
    out.push({ id: 'compat', label: 'Compatible with my build', count: applyFilters(rows, category, state).length })
  }
  for (const f of facetsFor(category)) {
    const active =
      (f.kind === 'enum' && state.enums[f.id]?.length) ||
      (f.kind === 'range' && state.ranges[f.id] && (state.ranges[f.id].min !== null || state.ranges[f.id].max !== null)) ||
      (f.kind === 'boolean' && state.bools[f.id])
    if (!active) continue
    out.push({ id: f.id, label: f.label, count: applyFilters(rows, category, state, { skipFacet: f.id, extra }).length })
  }
  return out.filter((l) => l.count > 0).sort((a, b) => b.count - a.count)
}

/** Remove one filter by id ("q", "compat" or a facet id). */
export function withoutFilter(state: BrowseState, id: string): BrowseState {
  if (id === 'q') return { ...state, q: '' }
  if (id === 'compat') return { ...state, compat: false }
  if (id === 'avail') return { ...state, avail: 'all' }
  const enums = { ...state.enums }
  const ranges = { ...state.ranges }
  const bools = { ...state.bools }
  delete enums[id]
  delete ranges[id]
  delete bools[id]
  return { ...state, enums, ranges, bools }
}

// ---------------------------------------------------------------------------
// Nouns
// ---------------------------------------------------------------------------

function lowerWords(s: string): string {
  return s
    .split(' ')
    .map((w) => (/^[A-Z]{2}/.test(w) ? w : w.toLowerCase()))
    .join(' ')
}

/** The category noun for a count, mid-sentence: "1 AV receiver", "12 TVs", "3 projector screens". */
export function categoryNoun(meta: { label: string; plural: string }, count: number): string {
  return lowerWords(count === 1 ? meta.label : meta.plural)
}
