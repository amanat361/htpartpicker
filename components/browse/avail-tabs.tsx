'use client'

import { cn } from '@/lib/ui/cn'
import { formatNumber } from '@/lib/ui/format'
import type { Avail } from './model'

const OPTIONS: { value: Avail; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'priced', label: 'Priced' },
  { value: 'unpriced', label: 'Unpriced' },
]

/**
 * Segmented control above the table: every part, parts with a store price, or parts without one
 * (older and discontinued models people already own). A radio group, so arrow keys move between
 * options and the selection follows focus.
 */
export function AvailTabs({
  value,
  counts,
  onChange,
  className,
}: {
  value: Avail
  counts: Record<Avail, number>
  onChange: (next: Avail) => void
  className?: string
}) {
  const move = (dir: 1 | -1) => {
    const i = OPTIONS.findIndex((o) => o.value === value)
    const next = OPTIONS[(i + dir + OPTIONS.length) % OPTIONS.length]
    onChange(next.value)
    requestAnimationFrame(() => document.getElementById(`avail-${next.value}`)?.focus())
  }
  return (
    <div
      role="radiogroup"
      aria-label="Price"
      className={cn('inline-flex max-w-full rounded-lg bg-fg/[0.055] p-0.5 ring-1 ring-border ring-inset', className)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault()
          move(1)
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault()
          move(-1)
        }
      }}
    >
      {OPTIONS.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            id={`avail-${o.value}`}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              'inline-flex h-9 min-w-0 items-center gap-1.5 rounded-md px-3 text-sm/5 font-medium whitespace-nowrap transition-[color,background-color,box-shadow] duration-150 ease-out outline-offset-1 focus-visible:outline-2 focus-visible:outline-accent sm:h-8',
              on ? 'bg-panel text-fg shadow-card ring-1 ring-border' : 'text-fg-muted hover:text-fg'
            )}
          >
            {o.label}
            <span className={cn('text-xs tabular-nums', on ? 'text-fg-muted' : 'text-fg-subtle')}>
              {formatNumber(counts[o.value], 0)}
            </span>
          </button>
        )
      })}
    </div>
  )
}
