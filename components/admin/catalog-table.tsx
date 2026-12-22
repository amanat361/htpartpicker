'use client'

import { useMutation, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { ArrowDown, ArrowUp, ExternalLink, Eye, EyeOff, PackageSearch, Plus, Search, X } from 'lucide-react'
import NextLink from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Badge } from '@/components/catalyst/badge'
import { Button } from '@/components/catalyst/button'
import { InputGroup, Input } from '@/components/catalyst/input'
import { Select } from '@/components/catalyst/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/catalyst/table'
import { BuildToastPortal, errorMessage, showBuildToast } from '@/components/build/build-toast'
import { ProductImage } from '@/components/browse/product-image'
import { EmptyState } from '@/components/ui/empty-state'
import { Kbd } from '@/components/ui/kbd'
import { Price } from '@/components/ui/price'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip } from '@/components/ui/tooltip'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { CATEGORIES, CATEGORY_BY_KEY } from '@/lib/catalog/categories'
import { isCategory, type Category } from '@/lib/catalog/types'
import { cn } from '@/lib/ui/cn'
import { formatDate, pluralize } from '@/lib/ui/format'
import { OpenReports } from './open-reports'
import { useRevalidateProducts } from './use-revalidate'

type Row = FunctionReturnType<typeof api.admin.listProducts>[number]
type Status = 'all' | 'visible' | 'hidden'
type SortKey = 'name' | 'price' | 'checked'
type Sort = { key: SortKey; dir: 'asc' | 'desc' }

/** Prices older than this read as stale in the table. */
const STALE_DAYS = 120

function daysSince(iso: string, now: number): number {
  const t = Date.parse(`${iso}T00:00:00Z`)
  return Number.isNaN(t) ? Infinity : Math.floor((now - t) / 86_400_000)
}

/** Filters live in the URL, so coming back from the editor keeps them. */
function useAdminFilters() {
  const params = useSearchParams()
  const q = params.get('q') ?? ''
  const rawCat = params.get('category')
  const category: Category | 'all' = rawCat && isCategory(rawCat) ? rawCat : 'all'
  const rawStatus = params.get('status')
  const status: Status = rawStatus === 'hidden' || rawStatus === 'visible' ? rawStatus : 'all'
  const rawSort = params.get('sort') ?? ''
  const [sk, sd] = rawSort.split('.')
  const sort: Sort = {
    key: sk === 'price' || sk === 'checked' ? sk : 'name',
    dir: sd === 'desc' ? 'desc' : 'asc',
  }
  const set = useCallback((patch: Record<string, string | null>) => {
    const live = new URLSearchParams(window.location.search)
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') live.delete(k)
      else live.set(k, v)
    }
    const qs = live.toString()
    window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`)
  }, [])
  return { q, category, status, sort, set }
}

/**
 * /admin: every product in the catalog, hidden ones included. Search, category and status
 * filters, sortable name/price/checked columns, and hide or unhide in one click.
 */
export function CatalogTable() {
  const rows = useQuery(api.admin.listProducts)
  const { q, category, status, sort, set } = useAdminFilters()
  const [query, setQuery] = useState(q)
  const deferred = useDeferredValue(query)
  const searchRef = useRef<HTMLInputElement>(null)
  const [now] = useState(() => Date.now())

  useEffect(() => {
    const t = setTimeout(() => set({ q: query.trim() || null }), 250)
    return () => clearTimeout(t)
  }, [query, set])

  // "/" focuses search, like the rest of the site.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      e.preventDefault()
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const counts = useMemo(() => {
    const byCat = new Map<Category, number>()
    let hidden = 0
    for (const r of rows ?? []) {
      byCat.set(r.category, (byCat.get(r.category) ?? 0) + 1)
      if (r.hidden) hidden++
    }
    return { byCat, hidden, total: rows?.length ?? 0 }
  }, [rows])

  const filtered = useMemo(() => {
    if (!rows) return []
    const terms = deferred.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const out = rows.filter((r) => {
      if (category !== 'all' && r.category !== category) return false
      if (status === 'hidden' && !r.hidden) return false
      if (status === 'visible' && r.hidden) return false
      if (terms.length === 0) return true
      const hay = `${r.brand} ${r.model} ${r.name} ${r.slug}`.toLowerCase()
      return terms.every((t) => hay.includes(t))
    })
    const dir = sort.dir === 'asc' ? 1 : -1
    return out.sort((a, b) => {
      if (sort.key === 'price') {
        if (a.bestPrice === null) return b.bestPrice === null ? a.name.localeCompare(b.name) : 1
        if (b.bestPrice === null) return -1
        return (a.bestPrice - b.bestPrice) * dir
      }
      if (sort.key === 'checked') return a.priceCheckedAt.localeCompare(b.priceCheckedAt) * dir || a.name.localeCompare(b.name)
      return a.name.localeCompare(b.name) * dir
    })
  }, [rows, deferred, category, status, sort])

  const filtersOn = q !== '' || category !== 'all' || status !== 'all'

  function toggleSort(key: SortKey) {
    const dir = sort.key === key && sort.dir === 'asc' ? 'desc' : 'asc'
    set({ sort: key === 'name' && dir === 'asc' ? null : `${key}.${dir}` })
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-8 pb-24 sm:px-6 sm:pt-12 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl/8 font-semibold tracking-[-0.025em] text-fg sm:text-3xl/9">Catalog</h1>
          <p className="mt-1 text-sm/6 text-fg-muted tabular-nums">
            {rows === undefined ? (
              <Skeleton className="inline-block h-3.5 w-40 align-middle" />
            ) : (
              <>
                {pluralize(counts.total, 'product')}
                {counts.hidden > 0 && <> · {counts.hidden} hidden</>}
              </>
            )}
          </p>
        </div>
        <Button href={category === 'all' ? '/admin/products/new' : `/admin/products/new?category=${category}`}>
          <Plus data-slot="icon" />
          New product
        </Button>
      </header>

      <OpenReports />

      <div className="mt-8 grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_10rem]">
        <InputGroup>
          <Search data-slot="icon" aria-hidden="true" />
          <Input
            ref={searchRef}
            type="search"
            aria-label="Search the catalog"
            placeholder="Search brand, model or slug"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && query !== '') {
                e.preventDefault()
                setQuery('')
              }
            }}
          />
        </InputGroup>
        <Select aria-label="Category" value={category} onChange={(e) => set({ category: e.target.value === 'all' ? null : e.target.value })}>
          <option value="all">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c.key} value={c.key}>
              {c.plural} ({counts.byCat.get(c.key) ?? 0})
            </option>
          ))}
        </Select>
        <Select aria-label="Status" value={status} onChange={(e) => set({ status: e.target.value === 'all' ? null : e.target.value })}>
          <option value="all">Visible and hidden</option>
          <option value="visible">Visible only</option>
          <option value="hidden">Hidden only ({counts.hidden})</option>
        </Select>
      </div>
      <p className="mt-2 hidden text-xs/5 text-fg-subtle sm:block">
        Press <Kbd>/</Kbd> to search
      </p>

      <div className="mt-6">
        {rows === undefined ? (
          <TableSkeleton />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={PackageSearch}
            title={rows.length === 0 ? 'The catalog is empty' : 'No products match'}
            description={rows.length === 0 ? 'Seed it with bun run seed, or add the first product.' : 'Try fewer words or another category.'}
            action={
              filtersOn ? (
                <Button
                  outline
                  onClick={() => {
                    setQuery('')
                    set({ q: null, category: null, status: null })
                  }}
                >
                  <X data-slot="icon" />
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            {filtersOn && (
              <p className="mb-2 text-sm/6 text-fg-muted tabular-nums">
                Showing {pluralize(filtered.length, 'product')}
              </p>
            )}
            <Rows rows={filtered} sort={sort} onSort={toggleSort} now={now} />
          </>
        )}
      </div>
      <BuildToastPortal />
    </div>
  )
}

function SortHeader({
  label,
  k,
  sort,
  onSort,
  align = 'left',
}: {
  label: string
  k: SortKey
  sort: Sort
  onSort: (k: SortKey) => void
  align?: 'left' | 'right'
}) {
  const active = sort.key === k
  const Icon = sort.dir === 'asc' ? ArrowUp : ArrowDown
  return (
    <TableHeader className={align === 'right' ? 'text-right' : undefined} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button
        type="button"
        onClick={() => onSort(k)}
        className={cn('inline-flex items-center gap-1 rounded-sm hover:text-fg', active && 'text-fg', align === 'right' && 'flex-row-reverse')}
      >
        {label}
        <Icon aria-hidden="true" className={cn('size-3', active ? 'opacity-100' : 'opacity-0')} strokeWidth={2} />
      </button>
    </TableHeader>
  )
}

function Rows({ rows, sort, onSort, now }: { rows: Row[]; sort: Sort; onSort: (k: SortKey) => void; now: number }) {
  return (
    <>
      <ul className="divide-y divide-border border-y border-border md:hidden">
        {rows.map((r) => (
          <li key={r._id} className="flex items-center gap-3 py-3">
            <NextLink href={`/admin/products/${r._id}`} className="-mx-2 flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-1 hover:bg-raised">
              <ProductImage src={r.imageUrl} alt="" category={r.category} size="xs" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-sm/5 font-medium text-fg">{r.name}</span>
                  {r.hidden && <Badge className="shrink-0">Hidden</Badge>}
                </span>
                <span className="block truncate text-xs/5 text-fg-muted tabular-nums">
                  {CATEGORY_BY_KEY[r.category].label} · <CheckedText iso={r.priceCheckedAt} now={now} />
                </span>
              </span>
              <Price value={r.bestPrice} style="whole" className="shrink-0 text-sm/5 font-medium" />
            </NextLink>
            <HideButton row={r} />
          </li>
        ))}
      </ul>

      <div className="hidden md:block">
        <Table dense className="[--gutter:--spacing(1)]">
          <TableHead>
            <TableRow>
              <SortHeader label="Product" k="name" sort={sort} onSort={onSort} />
              <TableHeader>Category</TableHeader>
              <SortHeader label="Best price" k="price" sort={sort} onSort={onSort} align="right" />
              <TableHeader className="text-right">Retailers</TableHeader>
              <SortHeader label="Price checked" k="checked" sort={sort} onSort={onSort} />
              <TableHeader>
                <span className="sr-only">Actions</span>
              </TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r._id} href={`/admin/products/${r._id}`} title={`Edit ${r.name}`}>
                <TableCell className="max-w-[26rem]">
                  <span className="flex items-center gap-3">
                    <ProductImage src={r.imageUrl} alt="" category={r.category} size="xs" />
                    <span className="min-w-0">
                      <span className="flex items-center gap-2">
                        <span className={cn('truncate font-medium', r.hidden ? 'text-fg-muted' : 'text-fg')}>{r.name}</span>
                        {r.hidden && <Badge className="shrink-0">Hidden</Badge>}
                      </span>
                      <span className="block truncate font-mono text-xs/5 text-fg-subtle">{r.slug}</span>
                    </span>
                  </span>
                </TableCell>
                <TableCell className="text-fg-muted">{CATEGORY_BY_KEY[r.category].label}</TableCell>
                <TableCell className="text-right">
                  <Price value={r.bestPrice} style="whole" className="font-medium" />
                  {r.priceCount === 0 && r.bestPrice !== null && <span className="ml-1 text-xs text-fg-subtle">MSRP</span>}
                </TableCell>
                <TableCell className="text-right text-fg-muted">{r.priceCount}</TableCell>
                <TableCell className="text-fg-muted">
                  <CheckedText iso={r.priceCheckedAt} now={now} />
                </TableCell>
                <TableCell className="w-0">
                  <div className="relative z-10 flex justify-end gap-1.5">
                    {!r.hidden && (
                      <Tooltip content="View on site">
                        <a
                          href={`/product/${r.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`View ${r.name} on site`}
                          className="inline-flex size-8 items-center justify-center rounded-lg border border-border-strong bg-panel text-fg-subtle shadow-card transition-colors duration-150 hover:bg-raised hover:text-fg"
                        >
                          <ExternalLink aria-hidden="true" className="size-4" strokeWidth={1.75} />
                        </a>
                      </Tooltip>
                    )}
                    <HideButton row={r} />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  )
}

function CheckedText({ iso, now }: { iso: string; now: number }) {
  const stale = daysSince(iso, now) > STALE_DAYS
  return (
    <span className={cn('whitespace-nowrap', stale && 'text-warn')} title={stale ? `Older than ${STALE_DAYS} days` : undefined}>
      {formatDate(iso) ?? iso}
    </span>
  )
}

function HideButton({ row }: { row: Row }) {
  const setHidden = useMutation(api.admin.setHidden).withOptimisticUpdate((store, args) => {
    const list = store.getQuery(api.admin.listProducts, {})
    if (list) store.setQuery(api.admin.listProducts, {}, list.map((r) => (r._id === args.id ? { ...r, hidden: args.hidden } : r)))
  })
  const revalidate = useRevalidateProducts()
  const label = row.hidden ? `Show ${row.name} on the site` : `Hide ${row.name} from the site`

  async function toggle(hidden: boolean, undo = false) {
    try {
      await setHidden({ id: row._id as Id<'products'>, hidden })
      revalidate(row.slug)
      if (!undo) {
        showBuildToast({
          message: hidden ? `Hid ${row.name}` : `${row.name} is live again`,
          action: { label: 'Undo', onClick: () => void toggle(!hidden, true) },
        })
      }
    } catch (e) {
      showBuildToast({ message: errorMessage(e), tone: 'err' })
    }
  }

  return (
    <Tooltip content={row.hidden ? 'Show on site' : 'Hide from site'} align="end">
      <button
        type="button"
        aria-label={label}
        onClick={() => void toggle(!row.hidden)}
        className={cn(
          'inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border-strong bg-panel shadow-card transition-colors duration-150 hover:bg-raised sm:size-8',
          row.hidden ? 'text-fg hover:text-fg' : 'text-fg-subtle hover:text-fg'
        )}
      >
        {row.hidden ? (
          <Eye aria-hidden="true" className="size-4" strokeWidth={1.75} />
        ) : (
          <EyeOff aria-hidden="true" className="size-4" strokeWidth={1.75} />
        )}
      </button>
    </Tooltip>
  )
}

export function TableSkeleton() {
  return (
    <div role="status" aria-label="Loading the catalog">
      <div className="border-b border-border-strong py-2.5">
        <Skeleton className="h-3 w-1/3" />
      </div>
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 border-b border-border px-1 py-2.5">
          <Skeleton className="size-10 rounded-md" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="hidden h-3.5 w-16 md:block" />
          <Skeleton className="h-3.5 w-14" />
          <Skeleton className="hidden h-3.5 w-24 md:block" />
          <Skeleton className="size-8" />
        </div>
      ))}
    </div>
  )
}
