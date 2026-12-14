import { Check } from 'lucide-react'
import { Spec } from '@/components/ui/spec'
import { facetsFor, getField, isCategory, projectorResolution, type Column } from '@/lib/catalog'
import { cn } from '@/lib/ui/cn'
import { formatHz, formatNumber, formatPrice } from '@/lib/ui/format'
import { displayPrice, type LeanProduct } from './model'

const Dash = ({ className }: { className?: string }) => (
  <span className={cn('text-fg-subtle', className)} aria-label="Unknown">
    –
  </span>
)

const Unit = ({ children }: { children: React.ReactNode }) => (
  <span className="ml-0.5 text-[0.82em] font-normal text-fg-subtle">{children}</span>
)

function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

/** "35 Hz-25 kHz" with each unit muted. */
function FreqRange({ low, high }: { low: number | null; high: number | null }) {
  if (low === null && high === null) return <Dash />
  const lo = formatHz(low)
  const hi = formatHz(high)
  return (
    <span className="whitespace-nowrap tabular-nums">
      {lo ? (
        <>
          {lo.value}
          <Unit>{lo.unit}</Unit>
        </>
      ) : (
        '?'
      )}
      <span className="px-0.5 text-fg-subtle">–</span>
      {hi ? (
        <>
          {hi.value}
          <Unit>{hi.unit}</Unit>
        </>
      ) : (
        '?'
      )}
    </span>
  )
}

/** UI label for a raw enum value ("tower" -> "Tower"), from the category's facet option labels. */
export function optionLabel(category: string, key: string, value: unknown): string | null {
  if (value == null || value === '') return null
  const raw = String(value)
  if (!isCategory(category)) return raw
  for (const f of facetsFor(category)) {
    if (f.kind === 'enum' && f.key === key && f.optionLabels?.[raw]) return f.optionLabels[raw]
  }
  return raw
}

/** Render one spec column for a product, following the column's format. */
export function CellValue({ product, column, className }: { product: LeanProduct; column: Column; className?: string }) {
  const p = product
  switch (column.format) {
    case 'price':
      return <Spec value={formatPrice(displayPrice(p), 'whole')} className={className} />
    case 'bool': {
      const v = getField(p, column.key)
      if (v === true)
        return (
          <span className={cn('inline-flex items-center text-fg', className)}>
            <Check aria-hidden="true" className="size-4" strokeWidth={2} />
            <span className="sr-only">Yes</span>
          </span>
        )
      if (v === false)
        return (
          <span className={cn('text-fg-subtle', className)} aria-label="No">
            –
          </span>
        )
      return <Dash className={className} />
    }
    case 'list': {
      const v = getField(p, column.key)
      if (!Array.isArray(v) || v.length === 0) return <Dash className={className} />
      return <span className={cn('text-fg-muted', className)}>{v.join(', ')}</span>
    }
    case 'throw': {
      const lo = num(p.specs.throwRatioMin)
      const hi = num(p.specs.throwRatioMax)
      if (lo === null) return <Dash className={className} />
      const text = hi !== null && hi !== lo ? `${formatNumber(lo)}–${formatNumber(hi)}` : formatNumber(lo)
      return <Spec value={text} unit=":1" className={className} />
    }
    case 'projectorRes':
      return <Spec value={projectorResolution(p.specs)} className={className} />
    case 'freqRange':
      return (
        <span className={className}>
          <FreqRange low={num(p.specs.freqLowHz)} high={num(p.specs.freqHighHz)} />
        </span>
      )
    case 'powerRange': {
      const lo = num(p.specs.powerMinW)
      const hi = num(p.specs.powerMaxW)
      if (lo === null && hi === null) return <Dash className={className} />
      const text = lo !== null && hi !== null ? `${formatNumber(lo)}–${formatNumber(hi)}` : hi !== null ? `up to ${formatNumber(hi)}` : `${formatNumber(lo)}+`
      return <Spec value={text} unit="W" className={className} />
    }
    case 'decimal': {
      const v = num(getField(p, column.key))
      return <Spec value={v === null ? null : v.toFixed(column.decimals ?? 1)} unit={column.unit} className={className} />
    }
    case 'int': {
      const v = num(getField(p, column.key))
      // Years read as 2026, never 2,026.
      const text = v === null ? null : column.key === 'releaseYear' ? String(Math.round(v)) : formatNumber(v, 0)
      return <Spec value={text} unit={column.unit} className={className} />
    }
    case 'mono': {
      const v = getField(p, column.key)
      return <Spec value={v == null ? null : String(v)} unit={column.unit} mono className={className} />
    }
    case 'text':
    default: {
      const v = optionLabel(p.category, column.key, getField(p, column.key))
      return <Spec value={v} unit={column.unit} className={className} />
    }
  }
}
