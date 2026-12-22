'use client'

import * as Headless from '@headlessui/react'
import { Search, SearchX, SlidersHorizontal, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/catalyst/button'
import { Select } from '@/components/catalyst/select'
import { Switch } from '@/components/catalyst/switch'
import { EmptyState } from '@/components/ui/empty-state'
import { Kbd } from '@/components/ui/kbd'
import { Skeleton } from '@/components/ui/skeleton'
import { useCatalog } from '@/hooks/useCatalog'
import {
  CATEGORY_BY_KEY,
  columnsFor,
  facetsFor,
  type Category,
  type Facet,
} from '@/lib/catalog'
import { formatNumber, formatPrice } from '@/lib/ui/format'
import { BrowseList, BrowseTable, BrowseTableSkeleton } from './browse-table'
import { optionLabel } from './cell'
import { useCompare } from './compare-store'
import { CompareTray } from './compare-tray'
import { LoadErrorBoundary } from './error-boundary'
import { FilterRail } from './filter-rail'
import {
  activeFilterCount,
  applyFilters,
  isPriced,
  categoryNoun,
  clearFilters,
  firstDir,
  groupRows,
  loosenSuggestions,
  parseState,
  sortableColumns,
  sortRows,
  withoutFilter,
  type BrowseState,
  type LeanProduct,
  type SortState,
} from './model'
import { RoleTabs } from './role-tabs'
import { useBrowseState } from './use-browse-state'
import { useCompat } from './use-compat'

/** The first screenful from the server and the full count, shown until the whole category loads. */
export type InitialRows = { rows: LeanProduct[]; models: number }
type UrlState = ReturnType<typeof useBrowseState>

/**
 * The category workhorse: filter rail, toolbar, sortable table (stacked list on phones), compare
 * tray. Reads the URL, so render it inside <Suspense> with <CategoryBrowserStatic> as fallback.
 * `initialRows` (fetched on the server) render until the live query answers, so the server HTML
 * lists real products and nothing pops in.
 */
export function CategoryBrowser({ category, initialRows }: { category: Category; initialRows?: InitialRows }) {
  return (
    <LoadErrorBoundary>
      <UrlBrowser category={category} initialRows={initialRows} />
    </LoadErrorBoundary>
  )
}

function UrlBrowser({ category, initialRows }: { category: Category; initialRows?: InitialRows }) {
  const url = useBrowseState(category)
  return <Browser category={category} initialRows={initialRows} url={url} />
}

const noop = () => {}

/**
 * The browser in its default state (no filters, default sort) from server rows, without reading
 * the URL. It is the Suspense fallback, so it is what the static shell holds; the URL-aware browser
 * replaces it as soon as the request's search params are known.
 */
export function CategoryBrowserStatic({ category, rows }: { category: Category; rows: InitialRows }) {
  const url = useMemo<UrlState>(() => [parseState(category, new URLSearchParams()), noop, undefined], [category])
  return (
    <LoadErrorBoundary>
      <Browser category={category} initialRows={rows} url={url} />
    </LoadErrorBoundary>
  )
}

function Browser({ category, initialRows, url }: { category: Category; initialRows?: InitialRows; url: UrlState }) {
  const meta = CATEGORY_BY_KEY[category]
  const full = useCatalog(category)
  const [state, setState, slot] = url
  // A filtered view needs every row, so the first screenful only stands in for the plain list.
  const plain = activeFilterCount(state) === 0 && state.sort === null
  const allRows = full ?? (plain ? initialRows?.rows : undefined)
  const compat = useCompat(allRows, slot)
  const compare = useCompare(category)
  const [sheetOpen, setSheetOpen] = useState(false)

  const facets = useMemo(() => facetsFor(category), [category])
  const isSpeaker = category === 'speaker'
  const compatOn = state.compat && compat.active
  const extra = compatOn ? compat.isOk : undefined

  const filtered = useMemo(
    () => (allRows ? applyFilters(allRows, category, state, { extra }) : undefined),
    [allRows, category, state, extra]
  )
  const sorted = useMemo(
    () => (filtered ? groupRows(sortRows(filtered, category, state.sort), category) : undefined),
    [filtered, category, state.sort]
  )
  const [limit, setLimit] = useState(PAGE)
  // A new question starts from the top of its answer.
  useEffect(() => setLimit(PAGE), [state])
  const more = useCallback(() => setLimit((n) => n + PAGE), [])

  // Rows under every filter but one facet, memoized per facet for this state.
  const rowsExcept = useMemo(() => {
    const cache = new Map<string, LeanProduct[]>()
    return (facetId: string) => {
      if (!allRows) return []
      let hit = cache.get(facetId)
      if (!hit) {
        hit = applyFilters(allRows, category, state, { skipFacet: facetId, extra })
        cache.set(facetId, hit)
      }
      return hit
    }
  }, [allRows, category, state, extra])

  const pricedCount = useMemo(() => rowsExcept('avail').filter(isPriced).length, [rowsExcept])

  const compatCount = useMemo(
    () => (allRows && compat.active ? applyFilters(allRows, category, state, { extra: compat.isOk }).length : 0),
    [allRows, category, state, compat.active, compat.isOk]
  )

  const compareIds = useMemo(() => new Set(compare.items.map((i) => i.id)), [compare.items])
  const toggle = compare.toggle
  const toggleCompare = useCallback(
    (p: LeanProduct) => {
      toggle({ id: p._id, name: p.name, brand: p.brand, imageUrl: p.imageUrl })
    },
    [toggle]
  )

  const update = useCallback((fn: (prev: BrowseState) => BrowseState) => setState(fn), [setState])
  const onSort = useCallback((sort: SortState | null) => setState((s) => ({ ...s, sort })), [setState])
  const activeCount = activeFilterCount({ ...state, compat: compatOn })

  if (allRows === undefined || sorted === undefined) {
    return <BrowserSkeleton category={category} />
  }

  if (allRows.length === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title={`No ${categoryNoun(meta, 2)} yet`}
        description="This part of the catalog is still being filled in. Check back soon."
      />
    )
  }

  const rail = !full ? (
    <RailSkeleton />
  ) : (
    <FilterRail
      category={category}
      facets={facets}
      allRows={allRows}
      rowsExcept={rowsExcept}
      state={state}
      setState={update}
      hidden={isSpeaker ? ['role'] : []}
      compat={compat.active ? { enabled: state.compat, count: compatCount, buildName: compat.buildName } : undefined}
    />
  )

  const count = full ? sorted.length : (initialRows?.models ?? sorted.length)
  const resultLabel = `${formatNumber(count, 0)} ${categoryNoun(meta, count)}`
  const shown = sorted.slice(0, limit)

  return (
    <div>
      {isSpeaker && (
        <div className="mb-5">
          <RoleTabs
            rows={rowsExcept('role')}
            allRows={allRows}
            selected={state.enums.role ?? []}
            onSelect={(role) => setState((s) => ({ ...s, enums: { ...s.enums, role: role ? [role] : [] } }))}
          />
        </div>
      )}

      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
        <aside aria-label="Filters" className="max-lg:hidden">
          <div className="sticky top-[4.5rem] -mr-3 max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain pr-3 pb-8">
            <div className="flex h-10 items-center justify-between">
              <h2 className="text-sm/5 font-semibold text-fg">Filters</h2>
              {activeCount > 0 && (
                <button
                  type="button"
                  onClick={() => setState(clearFilters)}
                  className="rounded px-1 text-xs/5 font-medium text-fg-muted transition-colors hover:text-fg"
                >
                  Clear all
                </button>
              )}
            </div>
            <div className="mt-2 border-t border-border pt-3">{rail}</div>
          </div>
        </aside>

        <div className="min-w-0">
          <Toolbar
            category={category}
            state={state}
            setState={setState}
            activeCount={activeCount}
            onOpenFilters={() => setSheetOpen(true)}
          />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <p className="text-sm/5 font-semibold text-fg tabular-nums" aria-live="polite">
              {resultLabel}
            </p>
            {full && pricedCount > 0 && pricedCount < full.length && (
              <Headless.Field className="flex items-center gap-2.5">
                <Headless.Label className="text-sm/5 text-fg-muted">In stores now</Headless.Label>
                <Switch checked={state.avail === 'priced'} onChange={(on) => setState((s) => ({ ...s, avail: on ? 'priced' : 'all' }))} />
              </Headless.Field>
            )}
          </div>
          <ActiveChips category={category} facets={facets} state={state} compatOn={compatOn} setState={setState} />

          {sorted.length === 0 ? (
            <NoResults
              category={category}
              allRows={allRows}
              state={state}
              compatOk={compat.active ? compat.isOk : null}
              setState={setState}
            />
          ) : (
            <div className="mt-4">
              <BrowseTable
                category={category}
                rows={shown}
                sort={state.sort}
                onSort={onSort}
                compat={compat.active ? compat.results : null}
                compareIds={compareIds}
                compareFull={compare.isFull}
                onToggleCompare={toggleCompare}
                slot={slot}
              />
              <BrowseList
                category={category}
                rows={shown}
                sort={state.sort}
                onSort={onSort}
                compat={compat.active ? compat.results : null}
                compareIds={compareIds}
                compareFull={compare.isFull}
                onToggleCompare={toggleCompare}
                slot={slot}
              />
              {limit < count && <LoadMore left={count - limit} onMore={more} />}
            </div>
          )}
          <CompareTray category={category} />
        </div>
      </div>

      <FilterSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        resultLabel={resultLabel}
        canClear={activeCount > 0}
        onClear={() => setState(clearFilters)}
      >
        {rail}
      </FilterSheet>
    </div>
  )
}

/** Rows drawn at a time; more arrive as the end of the list comes into view. */
const PAGE = 40

function LoadMore({ left, onMore }: { left: number; onMore: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const seen = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && onMore(), { rootMargin: '900px' })
    seen.observe(el)
    return () => seen.disconnect()
    // Re-observed per page: a list still in view after growing needs the next page too.
  }, [left, onMore])
  return (
    <div ref={ref} className="flex justify-center py-6">
      <Button plain onClick={onMore}>
        Show {formatNumber(left, 0)} more
      </Button>
    </div>
  )
}

function RailSkeleton() {
  return (
    <div className="divide-y divide-border" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((s) => (
        <div key={s} className="space-y-2.5 py-4">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-4/5" />
          {s % 2 === 0 && <Skeleton className="h-3 w-3/5" />}
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Toolbar: count, text filter, sort, filters button (phones)
// ---------------------------------------------------------------------------

function sortOptions(category: Category) {
  const out: { value: string; label: string }[] = [
    { value: '', label: 'Price, low to high' },
    { value: '-price', label: 'Price, high to low' },
    { value: 'name', label: 'Name, A to Z' },
  ]
  for (const c of sortableColumns(category)) {
    if (c.id === 'price' || c.id === 'name') continue
    const dir = firstDir(c)
    const numeric = c.format !== 'text' && c.format !== 'mono'
    const label = numeric
      ? `${c.label}, ${dir === 'desc' ? 'high to low' : 'low to high'}`
      : `${c.label}, A to Z`
    out.push({ value: `${dir === 'desc' ? '-' : ''}${c.id}`, label })
  }
  return out
}

function Toolbar({
  category,
  state,
  setState,
  activeCount,
  onOpenFilters,
}: {
  category: Category
  state: BrowseState
  setState: (fn: (prev: BrowseState) => BrowseState) => void
  activeCount: number
  onOpenFilters: () => void
}) {
  const meta = CATEGORY_BY_KEY[category]
  const [text, setText] = useState(state.q)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const sent = useRef(state.q)

  // Follow outside changes (Clear all, back) without clobbering typing.
  useEffect(() => {
    if (state.q !== sent.current) {
      sent.current = state.q
      setText(state.q)
    }
  }, [state.q])
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  const push = (value: string, delay: number) => {
    if (timer.current) clearTimeout(timer.current)
    const go = () => {
      sent.current = value
      setState((s) => ({ ...s, q: value }))
    }
    if (delay === 0) go()
    else timer.current = setTimeout(go, delay)
  }

  const options = useMemo(() => sortOptions(category), [category])
  const sortValue = state.sort ? `${state.sort.dir === 'desc' ? '-' : ''}${state.sort.id}` : ''
  const known = options.some((o) => o.value === sortValue)
  const col = state.sort ? columnsFor(category).find((c) => c.id === state.sort?.id) : undefined

  return (
    <div className="flex flex-col gap-3">
      {/* Phones: search gets its own full row so the placeholder and sort label never clip. */}
      <div className="flex w-full flex-wrap items-center gap-2 sm:flex-nowrap">
        <label className="relative flex h-11 min-w-0 flex-1 items-center rounded-lg border border-border-strong bg-panel shadow-card transition-shadow focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/20 max-sm:basis-full sm:h-10">
          <span className="sr-only">Filter {meta.plural.toLowerCase()} by name</span>
          <Search aria-hidden="true" className="ml-2.5 size-4 shrink-0 text-fg-subtle" strokeWidth={1.75} />
          <input
            type="search"
            data-search-target
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              push(e.target.value, 200)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && text) {
                e.preventDefault()
                setText('')
                push('', 0)
              }
            }}
            placeholder="Search by brand, name or model"
            autoComplete="off"
            spellCheck={false}
            className="h-full w-full min-w-0 bg-transparent px-2 text-sm text-fg outline-none placeholder:text-fg-subtle [&::-webkit-search-cancel-button]:hidden"
          />
          {text ? (
            <button
              type="button"
              aria-label="Clear text filter"
              onClick={() => {
                setText('')
                push('', 0)
              }}
              className="mr-1.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md text-fg-subtle hover:bg-raised hover:text-fg"
            >
              <X aria-hidden="true" className="size-3.5" strokeWidth={2} />
            </button>
          ) : (
            <Kbd className="mr-2 max-sm:hidden">/</Kbd>
          )}
        </label>
        <div className="w-44 shrink-0 max-sm:flex-1 xl:w-52">
          <Select
            aria-label="Sort"
            value={known ? sortValue : '__custom'}
            onChange={(e) => {
              const v = e.target.value
              if (v === '__custom') return
              setState((s) => ({
                ...s,
                sort: v === '' ? null : { id: v.replace(/^-/, ''), dir: v.startsWith('-') ? 'desc' : 'asc' },
              }))
            }}
          >
            {!known && col && state.sort && (
              <option value="__custom">
                {col.label}, {state.sort.dir === 'desc' ? 'high to low' : 'low to high'}
              </option>
            )}
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </div>
        <Button outline onClick={onOpenFilters} className="shrink-0 lg:hidden">
          <SlidersHorizontal data-slot="icon" aria-hidden="true" />
          Filters
          {activeCount > 0 && (
            <span className="-mr-1 inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-accent px-1 text-xs font-semibold text-accent-fg tabular-nums">
              {activeCount}
            </span>
          )}
        </Button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Active filter chips
// ---------------------------------------------------------------------------

function rangeText(facet: Facet & { kind: 'range' }, min: number | null, max: number | null): string {
  const f = (n: number) =>
    facet.format === 'price' ? (formatPrice(n, 'whole') ?? '') : `${facet.format === 'decimal' ? n.toFixed(facet.decimals ?? 1) : formatNumber(n, 0)}${facet.unit ? ` ${facet.unit}` : ''}`
  if (min !== null && max !== null) return `${f(min)} to ${f(max)}`
  if (min !== null) return `${f(min)} or more`
  return `up to ${f(max as number)}`
}

function ActiveChips({
  category,
  facets,
  state,
  compatOn,
  setState,
}: {
  category: Category
  facets: Facet[]
  state: BrowseState
  compatOn: boolean
  setState: (fn: (prev: BrowseState) => BrowseState) => void
}) {
  const chips: { key: string; label: string; remove: () => void }[] = []
  if (state.q.trim()) chips.push({ key: 'q', label: `“${state.q.trim()}”`, remove: () => setState((s) => ({ ...s, q: '' })) })
  // Price availability shows in its own segmented control, so it gets no chip.
  if (compatOn) chips.push({ key: 'compat', label: 'Compatible with my build', remove: () => setState((s) => ({ ...s, compat: false })) })
  for (const f of facets) {
    if (f.kind === 'enum') {
      // Speaker role lives in the tabs.
      if (category === 'speaker' && f.id === 'role') continue
      for (const v of state.enums[f.id] ?? []) {
        chips.push({
          key: `${f.id}:${v}`,
          label: f.id === 'brand' ? v : `${f.label}: ${optionLabel(category, f.key, v) ?? v}`,
          remove: () => setState((s) => ({ ...s, enums: { ...s.enums, [f.id]: (s.enums[f.id] ?? []).filter((x) => x !== v) } })),
        })
      }
    } else if (f.kind === 'range') {
      const r = state.ranges[f.id]
      if (r && (r.min !== null || r.max !== null)) {
        chips.push({ key: f.id, label: `${f.label} ${rangeText(f, r.min, r.max)}`, remove: () => setState((s) => withoutFilter(s, f.id)) })
      }
    } else if (state.bools[f.id]) {
      chips.push({ key: f.id, label: f.checkboxLabel, remove: () => setState((s) => withoutFilter(s, f.id)) })
    }
  }
  if (chips.length === 0) return null
  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5">
      {chips.map((c) => (
        <button
          key={c.key}
          type="button"
          onClick={c.remove}
          aria-label={`Remove filter ${c.label}`}
          className="group inline-flex h-7 max-w-full items-center gap-1 rounded-md bg-panel pr-1.5 pl-2.5 text-xs/5 font-medium text-fg ring-1 ring-border-strong transition-colors ring-inset hover:bg-raised"
        >
          <span className="truncate">{c.label}</span>
          <X aria-hidden="true" className="size-3 shrink-0 text-fg-subtle group-hover:text-fg" strokeWidth={2} />
        </button>
      ))}
      {chips.length > 1 && (
        <button
          type="button"
          onClick={() => setState(clearFilters)}
          className="ml-1 rounded px-1 text-xs/5 font-medium text-fg-muted transition-colors hover:text-fg"
        >
          Clear all
        </button>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// No results: name the filter to loosen
// ---------------------------------------------------------------------------

function NoResults({
  category,
  allRows,
  state,
  compatOk,
  setState,
}: {
  category: Category
  allRows: readonly LeanProduct[]
  state: BrowseState
  compatOk: ((p: LeanProduct) => boolean) | null
  setState: (fn: (prev: BrowseState) => BrowseState) => void
}) {
  const meta = CATEGORY_BY_KEY[category]
  const tips = useMemo(() => loosenSuggestions(allRows, category, state, compatOk), [allRows, category, state, compatOk])
  const top = tips[0]
  return (
    <EmptyState
      icon={SearchX}
      className="border-t border-border"
      title={`No ${categoryNoun(meta, 2)} match these filters`}
      description={
        top
          ? `Remove ${top.id === 'q' ? 'the search' : top.id === 'avail' ? 'the price filter' : `the ${top.label.toLowerCase()} filter`} to see ${formatNumber(top.count, 0)} ${categoryNoun(meta, top.count)}.`
          : 'Loosen a filter or clear them all.'
      }
      action={
        <div className="flex flex-wrap items-center justify-center gap-2">
          {top && (
            <Button outline onClick={() => setState((s) => withoutFilter(s, top.id))}>
              Remove {top.id === 'q' ? 'search' : top.id === 'avail' ? 'price filter' : top.label.toLowerCase()}
            </Button>
          )}
          <Button plain onClick={() => setState(clearFilters)}>
            Clear all filters
          </Button>
        </div>
      }
    />
  )
}

// ---------------------------------------------------------------------------
// Phone filter sheet
// ---------------------------------------------------------------------------

function FilterSheet({
  open,
  onClose,
  resultLabel,
  canClear,
  onClear,
  children,
}: {
  open: boolean
  onClose: () => void
  resultLabel: string
  canClear: boolean
  onClear: () => void
  children: React.ReactNode
}) {
  return (
    <Headless.Dialog open={open} onClose={onClose} className="relative z-50 lg:hidden">
      <Headless.DialogBackdrop
        transition
        className="fixed inset-0 bg-scrim transition duration-200 ease-out data-closed:opacity-0 data-leave:duration-150"
      />
      <Headless.DialogPanel
        transition
        className="fixed inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-2xl bg-panel shadow-pop ring-1 ring-border-strong transition duration-220 ease-out data-closed:translate-y-full data-leave:duration-180 data-leave:ease-in sm:inset-x-auto sm:inset-y-0 sm:right-0 sm:max-h-none sm:w-[24rem] sm:rounded-none sm:data-closed:translate-x-full sm:data-closed:translate-y-0"
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-border pr-2 pl-4">
          <Headless.DialogTitle className="text-base/6 font-semibold text-fg">Filters</Headless.DialogTitle>
          <div className="flex items-center gap-1">
            {canClear && (
              <Button plain onClick={onClear}>
                Clear all
              </Button>
            )}
            <Headless.CloseButton
              aria-label="Close filters"
              className="inline-flex size-10 items-center justify-center rounded-lg text-fg-muted hover:bg-raised hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
            >
              <X aria-hidden="true" className="size-5" strokeWidth={1.75} />
            </Headless.CloseButton>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-3 pb-4">{children}</div>
        <div className="shrink-0 border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Button onClick={onClose} className="w-full">
            Show {resultLabel}
          </Button>
        </div>
      </Headless.DialogPanel>
    </Headless.Dialog>
  )
}

// ---------------------------------------------------------------------------
// Skeleton (Suspense fallback and first load)
// ---------------------------------------------------------------------------

function BrowserSkeleton({ category }: { category: Category }) {
  return <CategoryBrowserSkeleton category={category} />
}

/** Mirrors the loaded layout: rail sections, toolbar, table rows. */
export function CategoryBrowserSkeleton({ category }: { category: Category }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading {CATEGORY_BY_KEY[category].plural.toLowerCase()}</span>
      {category === 'speaker' && (
        <div className="mb-5 flex gap-4 border-b border-border pt-1.5 pb-3" aria-hidden="true">
          {[28, 56, 70, 50, 62, 48, 70].map((w, i) => (
            <Skeleton key={i} className="h-4 shrink-0" style={{ width: w }} />
          ))}
        </div>
      )}
      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10" aria-hidden="true">
        <div className="max-lg:hidden">
          <div className="flex h-10 items-center">
            <Skeleton className="h-4 w-14" />
          </div>
          <div className="mt-2 border-t border-border">
            <RailSkeleton />
          </div>
        </div>
        <div className="min-w-0">
          <div className="flex flex-col gap-3">
            <div className="flex w-full flex-wrap gap-2 sm:flex-nowrap">
              <Skeleton className="h-11 flex-1 rounded-lg max-sm:basis-full sm:h-10" />
              <Skeleton className="h-10 w-44 rounded-lg max-sm:flex-1 xl:w-52" />
              <Skeleton className="h-10 w-24 rounded-lg lg:hidden" />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-9 w-56 rounded-lg" />
          </div>
          <div className="mt-4">
            <BrowseTableSkeleton category={category} />
          </div>
        </div>
      </div>
    </div>
  )
}

