/**
 * Pure helpers for community builds: gallery filters (kept in the URL), budget
 * buckets and the human timestamps on comments. No React, no Convex client;
 * unit-tested in model.test.ts.
 */
import { LAYOUT_OPTIONS } from '@/components/build/model'
import { formatDate } from '@/lib/ui/format'

export type Sort = 'top' | 'new'
export type DisplayFilter = 'tv' | 'projector'

export const BUDGETS = [
  { key: 'under-2k', label: 'Under $2,000', max: 2000 },
  { key: '2k-5k', label: '$2,000 to $5,000', min: 2000, max: 5000 },
  { key: '5k-10k', label: '$5,000 to $10,000', min: 5000, max: 10000 },
  { key: '10k-25k', label: '$10,000 to $25,000', min: 10000, max: 25000 },
  { key: '25k-plus', label: '$25,000 and up', min: 25000 },
] as const satisfies readonly { key: string; label: string; min?: number; max?: number }[]

export type BudgetKey = (typeof BUDGETS)[number]['key']

export const DISPLAY_FILTERS = [
  { key: 'tv', label: 'TV' },
  { key: 'projector', label: 'Projector' },
] as const satisfies readonly { key: DisplayFilter; label: string }[]

export type GalleryFilters = {
  sort: Sort
  budget: BudgetKey | null
  layout: string | null
  display: DisplayFilter | null
}

export const DEFAULT_FILTERS: GalleryFilters = { sort: 'top', budget: null, layout: null, display: null }

const LAYOUT_SET = new Set<string>(LAYOUT_OPTIONS)

/** Read filters from a query string; unknown values fall back to the defaults. */
export function parseFilters(params: URLSearchParams): GalleryFilters {
  const sort = params.get('sort') === 'new' ? 'new' : 'top'
  const b = params.get('budget')
  const budget = BUDGETS.find((x) => x.key === b)?.key ?? null
  const l = params.get('layout')
  const layout = l !== null && LAYOUT_SET.has(l) ? l : null
  const d = params.get('display')
  const display = d === 'tv' || d === 'projector' ? d : null
  return { sort, budget, layout, display }
}

/** Write filters into a query string, dropping defaults; other params are kept. */
export function serializeFilters(filters: GalleryFilters, base: URLSearchParams = new URLSearchParams()): string {
  const out = new URLSearchParams(base)
  for (const k of ['sort', 'budget', 'layout', 'display']) out.delete(k)
  if (filters.sort !== 'top') out.set('sort', filters.sort)
  if (filters.budget) out.set('budget', filters.budget)
  if (filters.layout) out.set('layout', filters.layout)
  if (filters.display) out.set('display', filters.display)
  return out.toString()
}

export function activeFilterCount(f: GalleryFilters): number {
  return (f.budget ? 1 : 0) + (f.layout ? 1 : 0) + (f.display ? 1 : 0)
}

/** The `listPublic` args for a filter state. */
export function queryArgs(f: GalleryFilters) {
  const budget = BUDGETS.find((b) => b.key === f.budget)
  return {
    sort: f.sort,
    ...(f.layout ? { layout: f.layout } : {}),
    ...(f.display ? { displayType: f.display } : {}),
    ...(budget && 'min' in budget ? { minTotal: budget.min } : {}),
    // Buckets are [min, max): $5,000 belongs to "$5,000 to $10,000".
    ...(budget && 'max' in budget ? { maxTotal: budget.max - 0.01 } : {}),
  }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function ordinal(n: number): string {
  const r = n % 100
  if (r >= 11 && r <= 13) return `${n}th`
  return `${n}${n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th'}`
}

/**
 * When something happened, in plain words: "just now", "12 min ago", "5 hours ago", then the
 * date: "dec 14th" this year, "dec 14th, 2025" before. Local time.
 */
export function humanTime(epochMs: number, now: number = Date.now()): string {
  const diff = Math.max(0, now - epochMs)
  const minutes = Math.floor(diff / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`
  const d = new Date(epochMs)
  const day = `${MONTHS[d.getMonth()]} ${ordinal(d.getDate())}`
  return d.getFullYear() === new Date(now).getFullYear() ? day : `${day}, ${d.getFullYear()}`
}

/** Full date for a title attribute: "Dec 14th, 2026". */
export function fullDate(epochMs: number): string {
  return formatDate(epochMs) ?? ''
}

/** Plain initials for a person: "Sam Amanat" -> "SA", "sam.amanat" -> "SA", "HT Part Picker" -> "HT". */
export function initials(name: string): string {
  const parts = name.trim().split(/[\s._-]+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return (parts[0]![0]! + parts[1]![0]!).toUpperCase()
}

/** "65\" TV", "120\" screen", or the plain type when the size is unknown. */
export function displayLabel(type: DisplayFilter | null, sizeIn: number | null): string | null {
  if (type === null) return null
  if (type === 'tv') return sizeIn ? `${sizeIn}" TV` : 'TV'
  return sizeIn ? `Projector, ${sizeIn}"` : 'Projector'
}
