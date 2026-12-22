'use client'

import * as Headless from '@headlessui/react'
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'
import NextLink from 'next/link'
import { memo, useEffect, useRef, useState } from 'react'
import { AddToBuildButton } from '@/components/build/add-to-build'
import { Checkbox } from '@/components/catalyst/checkbox'
import { RetailerMark } from '@/components/retailer/retailer-mark'
import { retailerInfo } from '@/components/retailer/retailer'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip } from '@/components/ui/tooltip'
import { COLUMNS, NAME_COLUMN, PRICE_COLUMN, type Category, type Column } from '@/lib/catalog'
import type { Slot } from '@/lib/catalog/types'
import { cn } from '@/lib/ui/cn'
import { formatPrice, pluralize } from '@/lib/ui/format'
import { CellValue } from './cell'
import { displayPrice, firstDir, isPriced, modelName, priceUnit, sizeOf, unitPrice, type BrowseRow, type LeanProduct, type SortState } from './model'
import { ProductImage } from './product-image'
import type { CompatResult } from './use-compat'

/**
 * Table width before it has been measured (server render, skeleton): the content column at the
 * max-w-7xl page width with the filter rail. Wider and narrower screens adjust after mount.
 */
const ASSUMED_WIDTH = 944

/**
 * Width the fixed parts of a row need (compare box, compat dot, a readable name, price, Add) and
 * what each spec column needs, from its format and header. The table shows only the leading spec
 * columns that fit, so names stay readable (two lines at most) and the page never scrolls sideways.
 */
const NAME_MIN = 300
const FIXED_WIDTH = 28 + 24 + NAME_MIN + 140 + 84

/** Rough rendered width of a spec column: the wider of its header and a typical value, plus padding. */
export function columnWidth(c: Column): number {
  const header = c.label.length * 7 + (c.hint ? 4 : 0)
  const value =
    c.format === 'freqRange'
      ? 104
      : c.format === 'powerRange'
        ? 76
        : c.format === 'list'
          ? 150
          : c.format === 'bool'
            ? 32
            : c.format === 'text'
              ? 92
              : c.format === 'mono'
                ? 64
                : 56 + (c.unit ? c.unit.length * 6 : 0)
  return Math.max(header, value) + 24
}

/** How many leading spec columns fit in `width`, never fewer than 2. */
export function fittingCount(columns: readonly Column[], width: number): number {
  let used = FIXED_WIDTH
  let n = 0
  for (const c of columns) {
    used += columnWidth(c)
    if (used > width) break
    n++
  }
  return Math.max(2, n)
}

function useFittingColumns(columns: readonly Column[]) {
  const ref = useRef<HTMLDivElement>(null)
  const [count, setCount] = useState(() => fittingCount(columns, ASSUMED_WIDTH))
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const w = el.clientWidth
      if (w === 0) return
      setCount(fittingCount(columns, w))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [columns])
  return [ref, count] as const
}

/** The column that names the variant (TVs and screens list one row per size). */
const PROMINENT: Partial<Record<Category, string>> = { tv: 'size', screen: 'diag', subwoofer: 'driver' }

export function productHref(p: Pick<LeanProduct, 'slug'>): string {
  return `/product/${p.slug}`
}

/** "Klipsch" muted, then the name without the brand repeated. */
export function splitName(p: Pick<LeanProduct, 'brand' | 'name'>): { brand: string; rest: string } {
  const name = p.name.trim()
  if (name.toLowerCase().startsWith(`${p.brand.toLowerCase()} `)) return { brand: p.brand, rest: name.slice(p.brand.length + 1) }
  return { brand: p.brand, rest: name }
}

export type TableProps = {
  category: Category
  rows: readonly BrowseRow[]
  sort: SortState | null
  onSort: (next: SortState | null) => void
  compat: Map<string, CompatResult> | null
  compareIds: ReadonlySet<string>
  compareFull: boolean
  onToggleCompare: (p: LeanProduct) => void
  /** The slot the build page asked for (`?slot=`); pins where Add puts a part. */
  slot?: Slot
}

// ---------------------------------------------------------------------------
// Desktop table
// ---------------------------------------------------------------------------

function SortHeader({
  column,
  sort,
  onSort,
  first = false,
  className,
}: {
  column: Column
  sort: SortState | null
  onSort: TableProps['onSort']
  /** The name column: tighter left padding next to the checkbox. */
  first?: boolean
  className?: string
}) {
  const sortable = column.sortKey !== null
  const active = sort?.id === column.id
  const right = column.align === 'right'
  const ariaSort = active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'

  const click = () => {
    if (!active) return onSort({ id: column.id, dir: firstDir(column) })
    // Third click returns to the default order.
    if (sort.dir === firstDir(column)) return onSort({ id: column.id, dir: sort.dir === 'asc' ? 'desc' : 'asc' })
    onSort(null)
  }

  const label = (
    <span className={cn('flex items-center gap-1', right && 'flex-row-reverse')}>
      <span className={cn(column.hint && 'underline decoration-fg-subtle/50 decoration-dotted underline-offset-[3px]')}>
        {column.label}
      </span>
      {sortable &&
        (active ? (
          sort.dir === 'asc' ? (
            <ArrowUp aria-hidden="true" className="size-3.5 text-accent-ink" strokeWidth={2} />
          ) : (
            <ArrowDown aria-hidden="true" className="size-3.5 text-accent-ink" strokeWidth={2} />
          )
        ) : (
          <ChevronsUpDown aria-hidden="true" className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" strokeWidth={2} />
        ))}
    </span>
  )

  const button = sortable ? (
    <button
      type="button"
      onClick={click}
      className={cn(
        'group -mx-1 inline-flex rounded px-1 py-0.5 whitespace-nowrap transition-colors hover:text-fg',
        active && 'text-fg'
      )}
    >
      {label}
    </button>
  ) : (
    <span className="inline-flex px-0 py-0.5 whitespace-nowrap">{label}</span>
  )

  return (
    <th
      scope="col"
      aria-sort={sortable ? ariaSort : undefined}
      className={cn('border-b border-border-strong py-2.5 text-xs/5 font-medium text-fg-muted', first ? 'pr-3 pl-2' : 'px-3', right ? 'text-right' : 'text-left', className)}
    >
      {column.hint ? (
        <Tooltip content={column.hint} side="bottom" align={right ? 'end' : 'start'}>
          {button}
        </Tooltip>
      ) : (
        button
      )}
    </th>
  )
}

function CompatDot({ result }: { result: CompatResult | undefined }) {
  if (!result) return <span className="block size-2" />
  const tone =
    result.status === 'compatible' ? 'bg-ok' : result.status === 'warning' ? 'bg-warn' : 'bg-err'
  const top = result.issues.find((i) => i.severity === 'error' || i.severity === 'warning')
  const text =
    result.status === 'compatible'
      ? 'Works with your build'
      : top
        ? top.title
        : result.status === 'warning'
          ? 'Works, with a warning'
          : 'Conflicts with your build'
  return (
    <Tooltip content={text} side="top" align="start">
      <span tabIndex={0} className="flex size-5 items-center justify-center rounded-full">
        <span className={cn('size-2 rounded-full', tone)} />
        <span className="sr-only">{text}</span>
      </span>
    </Tooltip>
  )
}

/**
 * Price, then where it comes from: the cheapest store's mark and name ("+2" when more stores carry
 * it), "MSRP" for a list price only, or nothing for a part without any price (it can still be added).
 */
function PriceCell({ p, align = 'right' }: { p: LeanProduct; align?: 'right' | 'left' }) {
  const price = displayPrice(p)
  const unit = priceUnit(p)
  const sourced = p.priceCount > 0 && p.bestRetailer !== null
  const store = sourced ? retailerInfo(p.bestRetailer as string, null, p.brand) : null
  return (
    <div className={cn('flex flex-col gap-0.5', align === 'right' ? 'items-end' : 'items-start')}>
      <span className="text-sm/5 font-semibold whitespace-nowrap text-fg tabular-nums">
        {price === null ? (
          <span className="font-normal text-fg-subtle">No price</span>
        ) : (
          <>
            {formatPrice(unitPrice(p), 'whole')}
            {unit && <span className="ml-1 text-xs font-normal text-fg-subtle">each</span>}
          </>
        )}
      </span>
      {store ? (
        <span className="flex max-w-36 items-center gap-1.5 text-xs/4 whitespace-nowrap text-fg-subtle">
          <RetailerMark info={store} size="xs" />
          <span className="min-w-0 truncate">{store.name}</span>
          {p.priceCount > 1 && (
            <span className="shrink-0 tabular-nums" title={pluralize(p.priceCount, 'store')}>
              +{p.priceCount - 1}
            </span>
          )}
        </span>
      ) : price !== null ? (
        <span className="text-xs/4 whitespace-nowrap text-fg-subtle">{unit === 'pair' ? `MSRP, pair ${formatPrice(price, 'whole')}` : 'MSRP'}</span>
      ) : null}
    </div>
  )
}

/** The sizes of a model as small buttons; picking one swaps the row to that size. */
function Sizes({ row, current, onPick }: { row: BrowseRow; current: LeanProduct; onPick: (id: string) => void }) {
  return (
    <span className="relative z-10 mt-1 flex flex-wrap gap-1" role="group" aria-label="Size">
      {row.sizes.map((s) => {
        const on = s._id === current._id
        return (
          <button
            key={s._id}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(s._id)}
            className={cn(
              'h-6 min-w-7 rounded-md px-1.5 text-xs/5 font-medium tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent max-lg:h-8 max-lg:min-w-9 max-lg:text-[13px]/5',
              on ? 'bg-accent-soft text-accent-ink' : isPriced(s) ? 'text-fg-muted hover:bg-raised hover:text-fg' : 'text-fg-subtle hover:bg-raised hover:text-fg'
            )}
          >
            {sizeOf(s)}″
          </button>
        )
      })}
    </span>
  )
}

/** The size a row shows: the visitor's pick while it still matches the filters, else the first match. */
function usePicked(row: BrowseRow) {
  const [picked, setPicked] = useState<string | null>(null)
  return [row.sizes.find((s) => s._id === picked) ?? row.lead, setPicked] as const
}

function NameCell({ p, row, onPick }: { p: LeanProduct; row: BrowseRow; onPick: (id: string) => void }) {
  const { brand, rest } = splitName(row.sizes.length > 0 ? { brand: p.brand, name: modelName(p.name) } : p)
  return (
    <div className="flex min-w-0 items-center gap-3">
      <ProductImage src={p.imageUrl} alt="" category={p.category} specs={p.specs} size="xs" />
      <div className="min-w-0">
        <NextLink
          href={productHref(p)}
          className="line-clamp-2 rounded-sm text-sm/5 font-medium text-pretty text-fg after:absolute after:inset-y-0 after:right-0 after:left-0 hover:underline hover:decoration-fg-subtle hover:underline-offset-2"
          title={p.name}
        >
          <span className="font-normal text-fg-muted">{brand}</span> {rest}
        </NextLink>
        {row.sizes.length > 0 ? (
          <Sizes row={row} current={p} onPick={onPick} />
        ) : (
          <span className="block truncate font-mono text-[11px]/4 text-fg-subtle">{p.model}</span>
        )}
      </div>
    </div>
  )
}

function CompareBox({ p, checked, disabled, onToggle }: { p: LeanProduct; checked: boolean; disabled: boolean; onToggle: () => void }) {
  const box = (
    <Checkbox
      checked={checked}
      disabled={disabled}
      onChange={onToggle}
      aria-label={checked ? `Remove ${p.name} from compare` : `Compare ${p.name}`}
      className="relative z-10"
    />
  )
  return disabled ? (
    <Tooltip content="Compare holds 4 parts" side="top" align="start">
      <span className="inline-flex">{box}</span>
    </Tooltip>
  ) : (
    box
  )
}

const Row = memo(function Row({
  row,
  category,
  specCols,
  compat: results,
  showCompat,
  compareIds,
  compareFull,
  onToggleCompare,
  slot,
}: {
  slot: Slot | undefined
  row: BrowseRow
  category: Category
  specCols: readonly Column[]
  compat: Map<string, CompatResult> | null
  showCompat: boolean
  compareIds: ReadonlySet<string>
  compareFull: boolean
  onToggleCompare: (p: LeanProduct) => void
}) {
  const prominent = PROMINENT[category]
  const [p, pick] = usePicked(row)
  const compat = results?.get(p._id)
  const inCompare = compareIds.has(p._id)
  return (
    <tr className={cn('transition-colors duration-150', inCompare ? 'bg-accent-soft/50 hover:bg-accent-soft/70' : 'hover:bg-fg/[0.025]')}>
      <td className="w-9 border-b border-border py-2.5 pr-1 pl-2 align-middle">
        <CompareBox p={p} checked={inCompare} disabled={!inCompare && compareFull} onToggle={() => onToggleCompare(p)} />
      </td>
      {showCompat && (
        <td className="w-6 border-b border-border px-0 py-2.5 align-middle">
          <span className="relative z-10 inline-flex">
            <CompatDot result={compat} />
          </span>
        </td>
      )}
      <td className="relative w-full max-w-0 border-b border-border py-2.5 pr-3 pl-2 align-middle">
        <NameCell p={p} row={row} onPick={pick} />
      </td>
      {specCols.map((c) => (
        <td
          key={c.id}
          className={cn(
            'border-b border-border px-3 py-2.5 align-middle text-sm/5 whitespace-nowrap',
            c.align === 'right' ? 'text-right' : 'text-left',
            c.id === prominent ? 'font-medium text-fg' : 'text-fg-muted'
          )}
        >
          <CellValue product={p} column={c} className={c.format === 'list' ? 'block max-w-48 truncate' : undefined} />
        </td>
      ))}
      <td className="border-b border-border px-3 py-2.5 text-right align-middle">
        <PriceCell p={p} />
      </td>
      <td className="w-px border-b border-border py-2.5 pr-2 pl-1 text-right align-middle">
        <span className="relative z-10 inline-flex">
          <AddToBuildButton product={p} slot={slot} size="sm" />
        </span>
      </td>
    </tr>
  )
})

export function BrowseTable({ category, rows, sort, onSort, compat, compareIds, compareFull, onToggleCompare, slot }: TableProps) {
  const all = COLUMNS[category]
  const [ref, fit] = useFittingColumns(all)
  const specCols = all.slice(0, fit)
  const showCompat = compat !== null
  return (
    <div ref={ref} className="max-lg:hidden">
      <table className="w-full border-separate border-spacing-0 text-left tabular-nums">
        <caption className="sr-only">Parts, sortable by column</caption>
        <thead className="sticky top-14 z-20 bg-bg">
          <tr>
            <th scope="col" className="w-9 border-b border-border-strong py-2 pr-1 pl-2">
              <span className="sr-only">Compare</span>
            </th>
            {showCompat && (
              <th scope="col" className="w-6 border-b border-border-strong px-0 py-2">
                <span className="sr-only">Compatibility</span>
              </th>
            )}
            <SortHeader column={NAME_COLUMN} sort={sort} onSort={onSort} first className="w-full" />
            {specCols.map((c) => (
              <SortHeader key={c.id} column={c} sort={sort} onSort={onSort} />
            ))}
            <SortHeader column={PRICE_COLUMN} sort={sort} onSort={onSort} />
            <th scope="col" className="w-px border-b border-border-strong py-2 pr-2 pl-1">
              <span className="sr-only">Add to build</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <Row
              key={row.key}
              row={row}
              category={category}
              specCols={specCols}
              compat={compat}
              showCompat={showCompat}
              compareIds={compareIds}
              compareFull={compareFull}
              onToggleCompare={onToggleCompare}
              slot={slot}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Phone and tablet list
// ---------------------------------------------------------------------------

export function BrowseList({ category, rows, compat, compareIds, compareFull, onToggleCompare, slot }: TableProps) {
  return (
    <ul className="-mx-4 divide-y divide-border border-y border-border sm:mx-0 lg:hidden">
      {rows.map((row) => (
        <ListItem
          key={row.key}
          row={row}
          category={category}
          compat={compat}
          compareIds={compareIds}
          compareFull={compareFull}
          onToggleCompare={onToggleCompare}
          slot={slot}
        />
      ))}
    </ul>
  )
}

const ListItem = memo(function ListItem({
  row,
  category,
  compat,
  compareIds,
  compareFull,
  onToggleCompare,
  slot,
}: Omit<TableProps, 'rows' | 'sort' | 'onSort'> & { row: BrowseRow }) {
  const mobileCols = COLUMNS[category].filter((c) => c.mobile).slice(0, 3)
  const prominent = PROMINENT[category]
  const [p, pick] = usePicked(row)
  const { brand, rest } = splitName(row.sizes.length > 0 ? { brand: p.brand, name: modelName(p.name) } : p)
  const inCompare = compareIds.has(p._id)
  const result = compat?.get(p._id)
  return (
    <li className={cn('relative flex gap-3.5 px-4 py-4 transition-colors sm:px-2', inCompare && 'bg-accent-soft/50')}>
      <div className="relative">
        <ProductImage src={p.imageUrl} alt="" category={p.category} specs={p.specs} size="md" />
        {compat && result && (
          <span className="absolute -top-1 -left-1 z-10 rounded-full bg-bg p-0.5">
            <CompatDot result={result} />
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <NextLink
              href={productHref(p)}
              className="line-clamp-2 text-[15px]/5 font-semibold text-fg after:absolute after:inset-0"
            >
              <span className="font-normal text-fg-muted">{brand}</span> {rest}
            </NextLink>
          </div>
          <div className="shrink-0 pt-px">
            <PriceCell p={p} />
          </div>
        </div>
        {row.sizes.length > 0 && <Sizes row={row} current={p} onPick={pick} />}
        <dl className="mt-1 flex flex-wrap gap-y-0.5 text-[13px]/5 text-fg-muted">
          {mobileCols.map((c, i) => (
            <div key={c.id} className="flex min-w-0 items-baseline">
              {i > 0 && (
                <span aria-hidden="true" className="px-1.5 text-fg-subtle">
                  ·
                </span>
              )}
              <dt className="sr-only">{c.label}</dt>
              <dd className={cn('truncate', c.id === prominent && 'font-medium text-fg')}>
                <CellValue product={p} column={c} />
                {c.format === 'bool' && <span className="ml-1">{c.label}</span>}
              </dd>
            </div>
          ))}
        </dl>
        <div className="relative z-10 mt-3 flex items-center justify-between gap-3">
          <Headless.Field className="flex items-center gap-2">
            <Checkbox
              checked={inCompare}
              disabled={!inCompare && compareFull}
              onChange={() => onToggleCompare(p)}
            />
            <Headless.Label className="text-[13px]/5 text-fg-muted select-none data-disabled:opacity-50">Compare</Headless.Label>
          </Headless.Field>
          <AddToBuildButton product={p} slot={slot} size="sm" />
        </div>
      </div>
    </li>
  )
})

// ---------------------------------------------------------------------------
// Skeletons (same structure as the real thing)
// ---------------------------------------------------------------------------

const WIDTHS = [62, 48, 70, 55, 66, 44, 58, 72, 50, 64]

export function BrowseTableSkeleton({ category, rows = 10 }: { category: Category; rows?: number }) {
  const specCols = COLUMNS[category].slice(0, fittingCount(COLUMNS[category], ASSUMED_WIDTH))
  return (
    <>
      <div className="max-lg:hidden" aria-hidden="true">
        <table className="w-full border-separate border-spacing-0">
          <thead>
            <tr>
              <th className="w-9 border-b border-border-strong py-2.5 pr-1 pl-2" />
              <th className="border-b border-border-strong py-2.5 pr-3 pl-2 text-left text-xs/5 font-medium text-fg-muted">
                {NAME_COLUMN.label}
              </th>
              {specCols.map((c) => (
                <th
                  key={c.id}
                  className={cn(
                    'border-b border-border-strong px-3 py-2.5 text-xs/5 font-medium whitespace-nowrap text-fg-muted',
                    c.align === 'right' ? 'text-right' : 'text-left'
                  )}
                >
                  {c.label}
                </th>
              ))}
              <th className="border-b border-border-strong px-3 py-2.5 text-right text-xs/5 font-medium text-fg-muted">
                {PRICE_COLUMN.label}
              </th>
              <th className="w-px border-b border-border-strong py-2.5 pr-2 pl-1" />
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }, (_, r) => (
              <tr key={r}>
                <td className="border-b border-border py-2.5 pr-1 pl-2">
                  <Skeleton className="size-4 rounded-[0.3125rem]" />
                </td>
                <td className="border-b border-border py-2.5 pr-3 pl-2">
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-10 shrink-0 rounded-md" />
                    <div className="w-full space-y-1.5">
                      <Skeleton className="h-3.5" style={{ width: `${WIDTHS[r % WIDTHS.length]}%` }} />
                      <Skeleton className="h-2.5 w-20" />
                    </div>
                  </div>
                </td>
                {specCols.map((c) => (
                  <td key={c.id} className="border-b border-border px-3 py-2.5">
                    <Skeleton className={cn('h-3.5 w-10', c.align === 'right' && 'ml-auto')} />
                  </td>
                ))}
                <td className="border-b border-border px-3 py-2.5">
                  <Skeleton className="ml-auto h-3.5 w-14" />
                  <Skeleton className="mt-1.5 ml-auto h-2.5 w-16" />
                </td>
                <td className="border-b border-border py-2.5 pr-2 pl-1">
                  <Skeleton className="h-8 w-[4.5rem] rounded-lg" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="-mx-4 divide-y divide-border border-y border-border sm:mx-0 lg:hidden" aria-hidden="true">
        {Array.from({ length: Math.min(rows, 6) }, (_, r) => (
          <li key={r} className="flex gap-3.5 px-4 py-4 sm:px-2">
            <Skeleton className="size-20 shrink-0 rounded-lg" />
            <div className="flex-1 space-y-2">
              <div className="flex justify-between gap-3">
                <Skeleton className="h-4" style={{ width: `${WIDTHS[r]}%` }} />
                <Skeleton className="h-4 w-14" />
              </div>
              <Skeleton className="h-3 w-1/2" />
              <div className="flex justify-between pt-1.5">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-8 w-[4.5rem] rounded-lg" />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
