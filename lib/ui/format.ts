/**
 * Formatters shared by every screen. All output is locale-stable (en-US) so server and
 * client renders match and hydration never flips a number.
 */

const usdWhole = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

const usdCents = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const usdCompact = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
})

const plain = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

export type PriceStyle = 'whole' | 'cents' | 'auto' | 'compact'

/**
 * Format a USD price. `auto` drops cents for whole-dollar amounts and keeps them otherwise
 * ($1,299 but $49.99). Returns null for null/undefined/NaN so callers can show a dash.
 */
export function formatPrice(value: number | null | undefined, style: PriceStyle = 'auto'): string | null {
  if (value == null || Number.isNaN(value)) return null
  switch (style) {
    case 'whole':
      return usdWhole.format(Math.round(value))
    case 'cents':
      return usdCents.format(value)
    case 'compact':
      return usdCompact.format(value)
    case 'auto':
      return Number.isInteger(value) ? usdWhole.format(value) : usdCents.format(value)
  }
}

/** Format a plain number with grouping and at most 2 decimals: 1200 -> "1,200", 2.35 -> "2.35". */
export function formatNumber(value: number | null | undefined, maximumFractionDigits = 2): string | null {
  if (value == null || Number.isNaN(value)) return null
  if (maximumFractionDigits === 2) return plain.format(value)
  return new Intl.NumberFormat('en-US', { maximumFractionDigits }).format(value)
}

/** A count with its noun: (1, "speaker") -> "1 speaker", (3, "speaker") -> "3 speakers". */
export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${formatNumber(count, 0)} ${count === 1 ? singular : plural}`
}

/** Frequency in Hz, switching to kHz at 1000: 20 -> "20 Hz", 20000 -> "20 kHz". */
export function formatHz(value: number | null | undefined): { value: string; unit: string } | null {
  if (value == null || Number.isNaN(value)) return null
  if (value >= 1000) return { value: formatNumber(value / 1000, 1) ?? '', unit: 'kHz' }
  return { value: formatNumber(value, 0) ?? '', unit: 'Hz' }
}

/** Feet and inches from decimal feet: 12.5 -> "12' 6\"". */
export function formatFeet(feet: number | null | undefined): string | null {
  if (feet == null || Number.isNaN(feet)) return null
  const whole = Math.floor(feet)
  const inches = Math.round((feet - whole) * 12)
  if (inches === 12) return `${whole + 1}'`
  return inches === 0 ? `${whole}'` : `${whole}' ${inches}"`
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

function ordinal(n: number): string {
  const rem100 = n % 100
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`
  switch (n % 10) {
    case 1:
      return `${n}st`
    case 2:
      return `${n}nd`
    case 3:
      return `${n}rd`
    default:
      return `${n}th`
  }
}

/**
 * Human date: "dec 14th, 2026". Accepts an ISO date ("2026-12-14"), ISO timestamp or epoch ms.
 * Date-only strings are read as calendar dates (no timezone shift).
 */
export function formatDate(input: string | number | Date | null | undefined): string | null {
  if (input == null) return null
  let y: number, m: number, d: number
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    ;[y, m, d] = input.split('-').map(Number) as [number, number, number]
    m -= 1
  } else {
    const date = input instanceof Date ? input : new Date(input)
    if (Number.isNaN(date.getTime())) return null
    y = date.getUTCFullYear()
    m = date.getUTCMonth()
    d = date.getUTCDate()
  }
  return `${MONTHS[m]} ${ordinal(d)}, ${y}`
}

/** Relative time for activity ("3 days ago"), falling back to formatDate after 30 days. */
export function formatRelative(epochMs: number, now: number = Date.now()): string {
  const diff = Math.max(0, now - epochMs)
  const minutes = Math.floor(diff / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${pluralize(minutes, 'minute')} ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${pluralize(hours, 'hour')} ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${pluralize(days, 'day')} ago`
  return formatDate(epochMs) ?? ''
}
