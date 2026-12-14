import { cn } from '@/lib/ui/cn'
import { formatPrice, type PriceStyle } from '@/lib/ui/format'

/**
 * A USD amount in tabular figures. Missing prices render a muted en dash with an accessible label,
 * so columns of prices stay aligned.
 */
export function Price({
  value,
  style = 'auto',
  className,
  emptyLabel = 'No price',
}: {
  value: number | null | undefined
  style?: PriceStyle
  className?: string
  emptyLabel?: string
}) {
  const text = formatPrice(value, style)
  if (text === null) {
    return (
      <span className={cn('text-fg-subtle tabular-nums', className)} aria-label={emptyLabel} title={emptyLabel}>
        –
      </span>
    )
  }
  return <span className={cn('whitespace-nowrap tabular-nums', className)}>{text}</span>
}
