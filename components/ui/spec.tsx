import { cn } from '@/lib/ui/cn'
import { formatNumber } from '@/lib/ui/format'

/**
 * A spec value with its unit small and muted beside it: 120 W, 2.35 :1, 87 dB.
 * Numbers are formatted (grouping, max 2 decimals); strings pass through. `mono` sets the value
 * in Geist Mono for model numbers and aligned columns. Null renders a muted en dash.
 */
export function Spec({
  value,
  unit,
  mono = false,
  className,
  unitClassName,
}: {
  value: number | string | null | undefined
  unit?: string
  mono?: boolean
  className?: string
  unitClassName?: string
}) {
  if (value == null || value === '' || (typeof value === 'number' && Number.isNaN(value))) {
    return (
      <span className={cn('text-fg-subtle', className)} aria-label="Unknown">
        –
      </span>
    )
  }
  const text = typeof value === 'number' ? formatNumber(value) : value
  return (
    <span className={cn('whitespace-nowrap tabular-nums', mono && 'font-mono text-[0.95em]', className)}>
      {text}
      {unit && (
        <span className={cn('ml-0.5 text-[0.82em] font-normal text-fg-subtle', unitClassName)}>
          {unit === '"' ? unit : `\u2009${unit}`}
        </span>
      )}
    </span>
  )
}
