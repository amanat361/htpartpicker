/**
 * The spec rows of the compare table for a category: the browse columns, then every facet the
 * columns don't already show, then year and tier. Each numeric row knows which way is better so
 * the table can mark the best value.
 */
import { LOWER_IS_BETTER, displayPrice, fieldValue, type LeanProduct } from '@/components/browse/model'
import { COLUMNS, FACETS, YEAR_COLUMN, type Category, type Column } from '@/lib/catalog'

export type CompareRow = {
  id: string
  label: string
  hint?: string
  column: Column
  /** Section heading the row sits under. */
  group: 'Key specs' | 'More specs' | 'About'
  better: 'high' | 'low' | null
}

/** Fields where a bigger number is the better one. */
const HIGHER_IS_BETTER = new Set([
  'specs.peakBrightnessNits',
  'specs.refreshHz',
  'specs.hdmiPorts',
  'specs.hdmi21Ports',
  'specs.hdmi21Inputs',
  'specs.hdmiInputs',
  'specs.lumens',
  'specs.amplifiedChannels',
  'specs.processingChannels',
  'specs.wattsPerChannel',
  'specs.subOutputs',
  'specs.channels',
  'specs.wattsPerChannel8',
  'specs.wattsPerChannel4',
  'specs.sensitivityDb',
  'specs.ampWattsRms',
  'specs.ampWattsPeak',
  'specs.maxRefreshHz',
  'releaseYear',
])

export function betterFor(key: string): 'high' | 'low' | null {
  if (LOWER_IS_BETTER.has(key)) return 'low'
  if (HIGHER_IS_BETTER.has(key)) return 'high'
  return null
}

export function compareRows(category: Category): CompareRow[] {
  const rows: CompareRow[] = []
  const seen = new Set<string>()
  for (const c of COLUMNS[category]) {
    seen.add(c.key)
    // Range columns also cover their second field.
    if (c.format === 'throw') seen.add('specs.throwRatioMax')
    if (c.format === 'freqRange') seen.add('specs.freqHighHz')
    if (c.format === 'powerRange') seen.add('specs.powerMinW')
    rows.push({ id: c.id, label: c.label, hint: c.hint, column: c, group: 'Key specs', better: c.format === 'int' || c.format === 'decimal' ? betterFor(c.key) : null })
  }
  for (const f of FACETS[category]) {
    if (seen.has(f.key)) continue
    seen.add(f.key)
    let column: Column
    if (f.kind === 'range') {
      column = { id: f.id, key: f.key, label: f.label, unit: f.unit, format: f.format === 'decimal' ? 'decimal' : 'int', decimals: f.decimals, align: 'right' }
    } else if (f.kind === 'enum') {
      column = { id: f.id, key: f.key, label: f.label, format: f.arrayField ? 'list' : 'text', align: 'left' }
    } else {
      column = { id: f.id, key: f.key, label: f.label, format: 'bool', align: 'left' }
    }
    rows.push({ id: f.id, label: f.label, hint: f.hint, column, group: 'More specs', better: f.kind === 'range' ? betterFor(f.key) : null })
  }
  rows.push({ id: 'year', label: 'Release year', column: YEAR_COLUMN, group: 'About', better: null })
  rows.push({
    id: 'tier',
    label: 'Tier',
    column: { id: 'tier', key: 'tier', label: 'Tier', format: 'text', align: 'left' },
    group: 'About',
    better: null,
  })
  return rows
}

/** A comparable key for a cell: identical keys mean "same value". */
export function cellKey(p: LeanProduct, column: Column): string {
  const v = (k: string) => JSON.stringify(fieldValue(p, k) ?? null)
  switch (column.format) {
    case 'throw':
      return `${v('specs.throwRatioMin')}|${v('specs.throwRatioMax')}`
    case 'freqRange':
      return `${v('specs.freqLowHz')}|${v('specs.freqHighHz')}`
    case 'powerRange':
      return `${v('specs.powerMinW')}|${v('specs.powerMaxW')}`
    case 'projectorRes':
      return `${v('specs.nativeResolution')}|${v('specs.pixelShift4K')}`
    case 'list': {
      const raw = fieldValue(p, column.key)
      return Array.isArray(raw) ? JSON.stringify([...raw].map(String).sort()) : 'null'
    }
    default:
      return v(column.key)
  }
}

/** Ids of the products holding the best value in a numeric row; empty when there's no contest. */
export function bestIn(products: readonly LeanProduct[], key: string, better: 'high' | 'low' | null): Set<string> {
  if (!better || products.length < 2) return new Set()
  const vals = products
    .map((p) => ({ id: p._id, n: key === 'bestPrice' ? displayPrice(p) : fieldValue(p, key) }))
    .filter((x): x is { id: typeof x.id; n: number } => typeof x.n === 'number' && Number.isFinite(x.n))
  if (vals.length < 2) return new Set()
  const target = better === 'high' ? Math.max(...vals.map((x) => x.n)) : Math.min(...vals.map((x) => x.n))
  const winners = vals.filter((x) => x.n === target)
  // Everyone tied is not a win.
  if (winners.length === vals.length) return new Set()
  return new Set(winners.map((x) => x.id))
}
