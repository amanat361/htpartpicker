'use client'

import * as Headless from '@headlessui/react'
import { ChevronDown } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Checkbox, CheckboxField } from '@/components/catalyst/checkbox'
import { Switch } from '@/components/catalyst/switch'
import type { BooleanFacet, Category, EnumFacet, Facet, RangeFacet } from '@/lib/catalog'
import { cn } from '@/lib/ui/cn'
import { formatNumber } from '@/lib/ui/format'
import {
  booleanCount,
  enumOptions,
  countMissing,
  rangeBounds,
  type BrowseState,
  type LeanProduct,
  type RangeValue,
} from './model'
import { RangeFilter } from './range-filter'

/** Facets open by default; the rest start collapsed unless they hold an active filter. */
const OPEN_BY_DEFAULT = 2
const ENUM_PREVIEW = 6

export type FilterRailProps = {
  category: Category
  facets: Facet[]
  /** Every row in the category (stable bounds and option lists). */
  allRows: readonly LeanProduct[]
  /** Rows matching every active filter except the given facet (for that facet's counts). */
  rowsExcept: (facetId: string) => readonly LeanProduct[]
  state: BrowseState
  setState: (fn: (prev: BrowseState) => BrowseState) => void
  /** Facet ids not to render (the speakers role tabs take over "role"). */
  hidden?: readonly string[]
  /** "Compatible with my build" switch, rendered first when present. */
  compat?: { enabled: boolean; count: number; buildName: string | null }
}

function isActive(facet: Facet, state: BrowseState): boolean {
  if (facet.kind === 'enum') return (state.enums[facet.id]?.length ?? 0) > 0
  if (facet.kind === 'range') {
    const r = state.ranges[facet.id]
    return !!r && (r.min !== null || r.max !== null)
  }
  return !!state.bools[facet.id]
}

/**
 * Whether a facet can narrow this category at all: an enum with two or more values, a range whose
 * rows span more than one value, a feature at least one row has but not every row. Facets that
 * can't change the result only add noise, so the rail leaves them out (unless one is active).
 */
function isUseful(facet: Facet, rows: readonly LeanProduct[], state: BrowseState): boolean {
  if (isActive(facet, state)) return true
  if (facet.kind === 'enum') return enumOptions(rows, rows, facet, []).length > 1
  if (facet.kind === 'range') {
    const b = rangeBounds(rows, facet)
    return b.min !== null && b.max !== null && b.max > b.min
  }
  const n = booleanCount(rows, facet.key)
  return n > 0 && n < rows.length
}

/** The facet list: sections with a hairline between, each collapsible. */
export function FilterRail({ category, facets, allRows, rowsExcept, state, setState, hidden = [], compat }: FilterRailProps) {
  const shown = useMemo(
    () => facets.filter((f) => !hidden.includes(f.id) && isUseful(f, allRows, state)),
    [facets, hidden, allRows, state]
  )

  const clearFacet = (f: Facet) =>
    setState((s) => {
      const enums = { ...s.enums }
      const ranges = { ...s.ranges }
      const bools = { ...s.bools }
      delete enums[f.id]
      delete ranges[f.id]
      delete bools[f.id]
      return { ...s, enums, ranges, bools }
    })

  // Booleans read best grouped as one "Features" block of switches.
  const bools = shown.filter((f): f is BooleanFacet => f.kind === 'boolean')
  const others = shown.filter((f) => f.kind !== 'boolean')

  return (
    <div className="divide-y divide-border" data-category={category}>
      {compat && (
        <div className="pb-4">
          <Headless.Field className="flex items-start justify-between gap-4">
            <span className="min-w-0">
              <Headless.Label className="block text-sm/5 font-medium text-fg">Compatible with my build</Headless.Label>
              <Headless.Description className="mt-0.5 block truncate text-xs/5 text-fg-subtle">
                {compat.buildName ? `Checks against ${compat.buildName}` : 'Hides parts that conflict'}
              </Headless.Description>
            </span>
            <span className="mt-0.5 flex shrink-0 items-center gap-2.5">
              <span className="text-xs text-fg-subtle tabular-nums">{formatNumber(compat.count, 0)}</span>
              <Switch checked={compat.enabled} onChange={(on) => setState((s) => ({ ...s, compat: on }))} />
            </span>
          </Headless.Field>
        </div>
      )}
      {others.map((f, i) => (
        <FacetSection
          key={f.id}
          facet={f}
          defaultOpen={i < OPEN_BY_DEFAULT || isActive(f, state)}
          active={isActive(f, state)}
          onClear={() => clearFacet(f)}
        >
          {f.kind === 'enum' ? (
            <EnumFilter facet={f} allRows={allRows} rows={rowsExcept(f.id)} state={state} setState={setState} />
          ) : (
            <RangeSection facet={f as RangeFacet} allRows={allRows} rows={rowsExcept(f.id)} state={state} setState={setState} />
          )}
        </FacetSection>
      ))}
      {bools.length > 0 && (
        <FacetSection
          facet={{ id: 'features', kind: 'boolean', key: '', label: 'Features', checkboxLabel: '' }}
          defaultOpen={bools.some((f) => isActive(f, state))}
          active={bools.some((f) => isActive(f, state))}
          onClear={() =>
            setState((s) => {
              const next = { ...s.bools }
              for (const f of bools) delete next[f.id]
              return { ...s, bools: next }
            })
          }
        >
          <div className="space-y-2.5">
            {bools.map((f) => {
              const count = booleanCount(rowsExcept(f.id), f.key)
              const on = !!state.bools[f.id]
              return (
                <Headless.Field key={f.id} className="flex items-center justify-between gap-3">
                  <Headless.Label className={cn('min-w-0 text-sm/5', count === 0 && !on ? 'text-fg-subtle' : 'text-fg-muted')}>
                    {f.checkboxLabel}
                  </Headless.Label>
                  <span className="flex shrink-0 items-center gap-2.5">
                    <span className="text-xs text-fg-subtle tabular-nums">{formatNumber(count, 0)}</span>
                    <Switch
                      checked={on}
                      disabled={count === 0 && !on}
                      onChange={(v) => setState((s) => ({ ...s, bools: { ...s.bools, [f.id]: v } }))}
                    />
                  </span>
                </Headless.Field>
              )
            })}
          </div>
        </FacetSection>
      )}
    </div>
  )
}

function FacetSection({
  facet,
  defaultOpen,
  active,
  onClear,
  children,
}: {
  facet: Facet
  defaultOpen: boolean
  active: boolean
  onClear: () => void
  children: React.ReactNode
}) {
  return (
    <Headless.Disclosure as="section" defaultOpen={defaultOpen} className="py-3.5">
      {({ open }) => (
        <>
          <div className="flex items-center gap-2">
            <Headless.DisclosureButton className="group -mx-1.5 flex min-h-9 min-w-0 flex-1 items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-sm/5 font-semibold text-fg outline-offset-0 focus-visible:outline-2 focus-visible:outline-accent">
              <span className="truncate">{facet.label}</span>
              {active && <span aria-label="Active" className="size-1.5 shrink-0 rounded-full bg-accent" />}
              <ChevronDown
                aria-hidden="true"
                className={cn('ml-auto size-4 shrink-0 text-fg-subtle transition-transform duration-200 ease-out', open && 'rotate-180')}
              />
            </Headless.DisclosureButton>
            {active && (
              <button
                type="button"
                onClick={onClear}
                className="shrink-0 rounded px-1 text-xs/5 font-medium text-fg-subtle transition-colors hover:text-fg"
              >
                Clear
              </button>
            )}
          </div>
          <Headless.DisclosurePanel className="pt-2 pb-1">{children}</Headless.DisclosurePanel>
        </>
      )}
    </Headless.Disclosure>
  )
}

function EnumFilter({
  facet,
  allRows,
  rows,
  state,
  setState,
}: {
  facet: EnumFacet
  allRows: readonly LeanProduct[]
  rows: readonly LeanProduct[]
  state: BrowseState
  setState: FilterRailProps['setState']
}) {
  const selected = state.enums[facet.id] ?? []
  // Values the other filters rule out are left off: a list of zeros is nothing to choose from.
  const options = useMemo(
    () => enumOptions(rows, allRows, facet, selected).filter((o) => o.count > 0 || selected.includes(o.value)),
    [rows, allRows, facet, selected],
  )
  const [expanded, setExpanded] = useState(false)
  if (options.length === 0) return <p className="text-sm/5 text-fg-subtle">Nothing to filter</p>

  const long = options.length > ENUM_PREVIEW + 2
  // Selected options always stay visible when collapsed.
  const visible = !long || expanded ? options : options.filter((o, i) => i < ENUM_PREVIEW || selected.includes(o.value))

  const toggle = (value: string, on: boolean) =>
    setState((s) => {
      const cur = s.enums[facet.id] ?? []
      const next = on ? [...cur.filter((v) => v !== value), value] : cur.filter((v) => v !== value)
      return { ...s, enums: { ...s.enums, [facet.id]: next } }
    })

  return (
    <div>
      <div className="space-y-2">
        {visible.map((o) => {
          const on = selected.includes(o.value)
          return (
            <CheckboxField key={o.value} className="items-center">
              <Checkbox checked={on} onChange={(v) => toggle(o.value, v)} />
              <Headless.Label data-slot="label" className="flex min-w-0 items-baseline justify-between gap-3 text-sm/5 select-none">
                <span className={cn('truncate', on ? 'text-fg' : 'text-fg-muted')}>{o.label}</span>
                <span className="shrink-0 text-xs text-fg-subtle tabular-nums">{formatNumber(o.count, 0)}</span>
              </Headless.Label>
            </CheckboxField>
          )
        })}
      </div>
      {long && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-2.5 rounded text-xs/5 font-medium text-fg-muted transition-colors hover:text-fg"
        >
          {expanded ? 'Show fewer' : `Show all ${options.length}`}
        </button>
      )}
    </div>
  )
}

function RangeSection({
  facet,
  allRows,
  rows,
  state,
  setState,
}: {
  facet: RangeFacet
  allRows: readonly LeanProduct[]
  /** Rows under every other filter, to count the ones this range hides for lack of data. */
  rows: readonly LeanProduct[]
  state: BrowseState
  setState: FilterRailProps['setState']
}) {
  const bounds = useMemo(() => rangeBounds(allRows, facet), [allRows, facet])
  const missing = useMemo(() => countMissing(rows, facet), [rows, facet])
  if (bounds.min === null || bounds.max === null) return <p className="text-sm/5 text-fg-subtle">No values yet</p>
  const value = state.ranges[facet.id]
  const active = !!value && (value.min !== null || value.max !== null)
  const included = value?.nulls === true
  return (
    <div>
      <RangeFilter
        facet={facet}
        bounds={{ min: bounds.min, max: bounds.max }}
        value={value}
        onChange={(next: RangeValue) =>
          setState((s) => {
            // Keep the "include without data" choice while the handles move.
            const nulls = s.ranges[facet.id]?.nulls
            return { ...s, ranges: { ...s.ranges, [facet.id]: nulls ? { ...next, nulls } : next } }
          })
        }
      />
      {active && missing > 0 && (
        <Headless.Field className="mt-3 flex items-center justify-between gap-3">
          <Headless.Label className="min-w-0 text-xs/5 text-fg-subtle">
            <span className="text-fg-muted tabular-nums">{formatNumber(missing, 0)}</span> without data{' '}
            {included ? 'included' : 'hidden'}
          </Headless.Label>
          <span className="flex shrink-0 items-center gap-2.5">
            <span className="text-xs/5 text-fg-subtle">Include</span>
            <Switch
              checked={included}
              onChange={(on) =>
                setState((s) => {
                  const cur = s.ranges[facet.id]
                  if (!cur) return s
                  const { nulls: _drop, ...rest } = cur
                  void _drop
                  return { ...s, ranges: { ...s.ranges, [facet.id]: on ? { ...rest, nulls: true } : rest } }
                })
              }
            />
          </span>
        </Headless.Field>
      )}
    </div>
  )
}
