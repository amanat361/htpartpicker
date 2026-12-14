'use client'

import { SPEAKER_ROLES, type SpeakerRole } from '@/lib/catalog'
import { cn } from '@/lib/ui/cn'
import { formatNumber } from '@/lib/ui/format'
import type { LeanProduct } from './model'

const ROLE_TABS: Record<SpeakerRole, string> = {
  tower: 'Towers',
  bookshelf: 'Bookshelf',
  center: 'Center',
  surround: 'Surround',
  height: 'Height',
  'in-ceiling': 'In-ceiling',
  'in-wall': 'In-wall',
  'atmos-module': 'Atmos modules',
  'satellite-pack': 'Satellite packs',
}

/**
 * Speaker type as tabs above the table: the first thing anyone filters speakers by. Counts follow
 * every other filter. Scrolls sideways inside itself on phones; the page never does.
 */
export function RoleTabs({
  rows,
  allRows,
  selected,
  onSelect,
}: {
  /** Rows under every filter except the role. */
  rows: readonly LeanProduct[]
  allRows: readonly LeanProduct[]
  selected: readonly string[]
  onSelect: (role: string | null) => void
}) {
  const counts = new Map<string, number>()
  for (const r of rows) {
    const role = String(r.specs.role ?? '')
    counts.set(role, (counts.get(role) ?? 0) + 1)
  }
  const present = new Set(allRows.map((r) => String(r.specs.role ?? '')))
  const roles = SPEAKER_ROLES.filter((r) => present.has(r) || selected.includes(r))
  const current = selected.length === 1 ? selected[0] : selected.length === 0 ? null : 'multi'

  const tab = (key: string | null, label: string, count: number) => {
    const active = current === key
    return (
      <button
        key={key ?? 'all'}
        type="button"
        role="tab"
        aria-selected={active}
        onClick={() => onSelect(key)}
        className={cn(
          'relative flex shrink-0 items-baseline gap-1.5 rounded-md px-2.5 pt-1.5 pb-2.5 text-sm/5 font-medium whitespace-nowrap transition-colors duration-150',
          active ? 'text-fg' : count === 0 ? 'text-fg-subtle hover:text-fg-muted' : 'text-fg-muted hover:text-fg'
        )}
      >
        {label}
        <span className="text-xs font-normal text-fg-subtle tabular-nums">{formatNumber(count, 0)}</span>
        {active && <span aria-hidden="true" className="absolute inset-x-2.5 -bottom-px h-0.5 rounded-full bg-accent" />}
      </button>
    )
  }

  return (
    <div className="-mx-4 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
      <div role="tablist" aria-label="Speaker type" className="flex w-max min-w-full gap-0.5 border-b border-border">
        {tab(null, 'All', rows.length)}
        {roles.map((r) => tab(r, ROLE_TABS[r], counts.get(r) ?? 0))}
      </div>
    </div>
  )
}
