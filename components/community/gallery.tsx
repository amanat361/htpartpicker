'use client'

/**
 * /builds: published builds in a grid. Sort (Top, New) and filters (budget, layout, display) live
 * in the URL so a filtered gallery is a shareable link. Pages load as the end of the grid scrolls
 * into view, with a button as the fallback.
 *
 * Filters run after the index read on the server (convex/community.ts listPublic), so a filtered
 * page can come back short: the loader keeps fetching until the grid has a full page or the list
 * is exhausted.
 */
import { usePaginatedQuery } from 'convex/react'
import { SearchX, Users, X } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { Button } from '@/components/catalyst/button'
import { Listbox, ListboxLabel, ListboxOption } from '@/components/catalyst/listbox'
import { LAYOUT_OPTIONS, layoutLabel } from '@/components/build/model'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingRegion } from '@/components/ui/skeleton'
import { api } from '@/convex/_generated/api'
import { cn } from '@/lib/ui/cn'
import { BuildCard, BuildCardSkeleton } from './build-card'
import {
  activeFilterCount,
  BUDGETS,
  DEFAULT_FILTERS,
  DISPLAY_FILTERS,
  parseFilters,
  queryArgs,
  serializeFilters,
  type BudgetKey,
  type DisplayFilter,
  type GalleryFilters,
  type Sort,
} from './model'

const PAGE = 12

function useGalleryFilters() {
  const params = useSearchParams()
  const filters = useMemo(() => parseFilters(new URLSearchParams(params.toString())), [params])
  const setFilters = useCallback((patch: Partial<GalleryFilters> | null) => {
    const live = new URLSearchParams(window.location.search)
    const next = patch === null ? { ...DEFAULT_FILTERS, sort: parseFilters(live).sort } : { ...parseFilters(live), ...patch }
    const qs = serializeFilters(next, live)
    const url = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`
    if (url !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
      window.history.replaceState(null, '', url)
    }
  }, [])
  return [filters, setFilters] as const
}

export function Gallery() {
  const [filters, setFilters] = useGalleryFilters()
  const args = useMemo(() => queryArgs(filters), [filters])
  const { results, status, loadMore } = usePaginatedQuery(api.community.listPublic, args, { initialNumItems: PAGE })
  const filtered = activeFilterCount(filters) > 0

  // Filtered pages can come back short: keep loading until a page's worth is on screen.
  const wanted = useRef(PAGE)
  useEffect(() => {
    wanted.current = PAGE
  }, [args])
  useEffect(() => {
    if (status === 'CanLoadMore' && results.length < wanted.current) loadMore(PAGE)
  }, [status, results.length, loadMore])

  const sentinel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = sentinel.current
    if (!el || status !== 'CanLoadMore') return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          wanted.current = results.length + PAGE
          loadMore(PAGE)
        }
      },
      { rootMargin: '600px 0px' }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [status, results.length, loadMore])

  const firstLoad = status === 'LoadingFirstPage' || (results.length === 0 && status === 'CanLoadMore')
  const loadingMore = status === 'LoadingMore' || (status === 'CanLoadMore' && results.length < wanted.current)

  return (
    <div>
      <Toolbar filters={filters} setFilters={setFilters} />

      <div className="mt-6">
        {firstLoad ? (
          <LoadingRegion label="Loading builds">
            <Grid>
              {Array.from({ length: 6 }, (_, i) => (
                <BuildCardSkeleton key={i} />
              ))}
            </Grid>
          </LoadingRegion>
        ) : results.length === 0 ? (
          filtered ? (
            <EmptyState
              icon={SearchX}
              title="No builds match these filters"
              description="Widen the budget or try another layout."
              action={
                <Button outline onClick={() => setFilters(null)}>
                  <X data-slot="icon" />
                  Clear filters
                </Button>
              }
              className="py-24"
            />
          ) : (
            <EmptyState
              icon={Users}
              title="No published builds yet"
              description="Publish yours from the build page and it shows up here."
              action={<Button href="/build">Go to my build</Button>}
              className="py-24"
            />
          )
        ) : (
          <>
            <h2 className="sr-only">Builds</h2>
            <Grid>
              {results.map((b, i) => (
                <BuildCard key={b.buildId} build={b} priority={i < 3} />
              ))}
              {loadingMore && Array.from({ length: 3 }, (_, i) => <BuildCardSkeleton key={`more-${i}`} />)}
            </Grid>
            <div ref={sentinel} aria-hidden="true" className="h-px" />
            {status === 'CanLoadMore' && !loadingMore && (
              <div className="mt-8 flex justify-center">
                <Button
                  outline
                  onClick={() => {
                    wanted.current = results.length + PAGE
                    loadMore(PAGE)
                  }}
                >
                  Show more builds
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">{children}</div>
}

// ---------------------------------------------------------------------------
// Toolbar
// ---------------------------------------------------------------------------

function Toolbar({
  filters,
  setFilters,
}: {
  filters: GalleryFilters
  setFilters: (patch: Partial<GalleryFilters> | null) => void
}) {
  const count = activeFilterCount(filters)
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <Segmented<Sort>
        label="Sort builds"
        value={filters.sort}
        onChange={(sort) => setFilters({ sort })}
        options={[
          { value: 'top', label: 'Top' },
          { value: 'new', label: 'New' },
        ]}
      />
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <div className="sm:w-48">
          <Listbox<BudgetKey | null>
            aria-label="Budget"
            value={filters.budget}
            onChange={(budget) => setFilters({ budget })}
          >
            <ListboxOption value={null}>
              <ListboxLabel>Any budget</ListboxLabel>
            </ListboxOption>
            {BUDGETS.map((b) => (
              <ListboxOption key={b.key} value={b.key}>
                <ListboxLabel>{b.label}</ListboxLabel>
              </ListboxOption>
            ))}
          </Listbox>
        </div>
        <div className="sm:w-40">
          <Listbox<string | null> aria-label="Layout" value={filters.layout} onChange={(layout) => setFilters({ layout })}>
            <ListboxOption value={null}>
              <ListboxLabel>Any layout</ListboxLabel>
            </ListboxOption>
            {LAYOUT_OPTIONS.map((l) => (
              <ListboxOption key={l} value={l}>
                <ListboxLabel className="tabular-nums">{layoutLabel(l)}</ListboxLabel>
              </ListboxOption>
            ))}
          </Listbox>
        </div>
        <div className="col-span-2 flex items-center gap-2">
          <Segmented<DisplayFilter | 'any'>
            label="Display type"
            value={filters.display ?? 'any'}
            onChange={(d) => setFilters({ display: d === 'any' ? null : d })}
            options={[{ value: 'any', label: 'Any display' }, ...DISPLAY_FILTERS.map((d) => ({ value: d.key, label: d.label }))]}
            className="flex-1 sm:flex-none"
          />
          {count > 0 && (
            <Button plain onClick={() => setFilters(null)} className="shrink-0">
              <X data-slot="icon" />
              Clear
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

/** A row of mutually exclusive buttons (radio group), keyboard friendly with arrow keys. */
function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
  className?: string
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn('inline-flex h-11 items-center rounded-lg border border-border-strong bg-panel p-0.5 shadow-card sm:h-9', className)}
      onKeyDown={(e) => {
        const at = options.findIndex((o) => o.value === value)
        const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
        if (step === 0) return
        e.preventDefault()
        const next = (at + step + options.length) % options.length
        onChange(options[next]!.value)
        refs.current[next]?.focus()
      }}
    >
      {options.map((o, i) => {
        const selected = o.value === value
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              'h-full flex-1 rounded-md px-3 text-sm/5 font-medium whitespace-nowrap transition-colors duration-150',
              'focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-accent',
              selected ? 'bg-raised text-fg shadow-card ring-1 ring-border-strong' : 'text-fg-muted hover:text-fg'
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
