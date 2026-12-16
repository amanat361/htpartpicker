'use client'

import mobile from './mobile.module.css'
import * as Headless from '@headlessui/react'
import { useQuery } from 'convex/react'
import { Layers, Plus, X } from 'lucide-react'
import NextLink from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Fragment, useEffect, useMemo, useState } from 'react'
import { productHref, splitName } from '@/components/browse/browse-table'
import { CellValue } from '@/components/browse/cell'
import { COMPARE_MAX, setCompareItems } from '@/components/browse/compare-store'
import { LoadErrorBoundary } from '@/components/browse/error-boundary'
import { categoryNoun, displayPrice, priceUnit, type LeanProduct } from '@/components/browse/model'
import { ProductImage } from '@/components/browse/product-image'
import { AddToBuildButton } from '@/components/build/add-to-build'
import { Switch } from '@/components/catalyst/switch'
import { RetailerMark } from '@/components/retailer/retailer-mark'
import { retailerInfo } from '@/components/retailer/retailer'
import { CategoryIcon } from '@/components/shell/category-icon'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip } from '@/components/ui/tooltip'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { CATEGORIES, CATEGORY_BY_KEY, type Category } from '@/lib/catalog'
import { cn } from '@/lib/ui/cn'
import { formatPrice, pluralize } from '@/lib/ui/format'
import { bestIn, cellKey, compareRows, type CompareRow } from './rows'

/** Convex ids are short lowercase base32 strings; anything else in a hand-edited link is dropped. */
const ID_RE = /^[a-z0-9]{16,48}$/

function idsFrom(params: URLSearchParams): string[] {
  const raw = params.get('ids') ?? ''
  return [...new Set(raw.split(',').map((s) => s.trim()).filter((s) => ID_RE.test(s)))].slice(0, COMPARE_MAX)
}

function writeIds(ids: string[]) {
  const url = ids.length ? `${window.location.pathname}?ids=${ids.join(',')}` : window.location.pathname
  window.history.replaceState(null, '', url)
}

/** /compare: side-by-side specs for up to 4 parts of one category. Render inside <Suspense>. */
export function CompareView() {
  return (
    <LoadErrorBoundary title="We couldn’t load this comparison" description="The link may be broken. Try again, or start over from a category.">
      <CompareInner />
    </LoadErrorBoundary>
  )
}

function CompareInner() {
  const params = useSearchParams()
  const ids = useMemo(() => idsFrom(new URLSearchParams(params.toString())), [params])
  const result = useQuery(api.products.getMany, ids.length ? { ids: ids as Id<'products'>[] } : 'skip')

  const products = useMemo(() => (result ?? []).filter((p): p is LeanProduct => p !== null && !p.hidden), [result])

  if (ids.length === 0) return <NothingToCompare />
  if (result === undefined) return <CompareSkeleton columns={ids.length} />
  if (products.length === 0) return <NothingToCompare missing />
  return <CompareTable products={products} />
}

function NothingToCompare({ missing = false }: { missing?: boolean }) {
  return (
    <div>
      <EmptyState
        icon={Layers}
        title={missing ? 'These parts are no longer listed' : 'Pick parts to compare'}
        description="Tick Compare on up to 4 parts in any category, then open the tray at the bottom."
      />
      <ul className="mx-auto grid max-w-3xl grid-cols-2 gap-x-6 border-t border-border sm:grid-cols-3">
        {CATEGORIES.map((c) => (
          <li key={c.key} className="border-b border-border">
            <NextLink
              href={`/products/${c.slug}`}
              className="group -mx-2 flex items-center gap-2.5 rounded-md px-2 py-3 text-sm/5 font-medium text-fg-muted transition-colors hover:bg-raised hover:text-fg"
            >
              <CategoryIcon name={c.icon} className="size-4 shrink-0 text-fg-subtle group-hover:text-accent-ink" />
              {c.plural}
            </NextLink>
          </li>
        ))}
      </ul>
    </div>
  )
}

function CompareTable({ products }: { products: LeanProduct[] }) {
  const category = products[0].category as Category
  const meta = CATEGORY_BY_KEY[category]
  const mixed = products.some((p) => p.category !== category)
  const [onlyDiff, setOnlyDiff] = useState(false)

  // Keep the category's compare tray in step with what is on screen.
  useEffect(() => {
    if (mixed) return
    setCompareItems(
      category,
      products.map((p) => ({ id: p._id, name: p.name, brand: p.brand, imageUrl: p.imageUrl }))
    )
  }, [products, category, mixed])

  const remove = (id: string) => writeIds(products.filter((p) => p._id !== id).map((p) => p._id))

  const rows = useMemo(() => (mixed ? compareRows(category).filter((r) => r.group === 'About') : compareRows(category)), [category, mixed])
  const shown = useMemo(
    () =>
      rows.map((r) => {
        const keys = new Set(products.map((p) => cellKey(p, r.column)))
        const differs = keys.size > 1
        return { row: r, differs, best: bestIn(products, r.column.key, r.better) }
      }),
    [rows, products]
  )
  const visible = onlyDiff ? shown.filter((s) => s.differs) : shown
  const diffCount = shown.filter((s) => s.differs).length
  const priceBest = bestIn(products, 'bestPrice', 'low')
  const canAdd = !mixed && products.length < COMPARE_MAX
  const colCount = products.length + (canAdd ? 1 : 0)

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="text-sm/5 text-fg-muted">
          {mixed ? (
            'These parts are from different categories, so only price and basics line up.'
          ) : (
            <>
              <span className="font-medium text-fg">{pluralize(products.length, categoryNoun(meta, 1), categoryNoun(meta, 2))}</span>
              <span className="text-fg-subtle"> · </span>
              {diffCount === 0 ? 'No spec differences' : `${pluralize(diffCount, 'spec')} differ`}
            </>
          )}
        </p>
        <div className="flex items-center gap-5">
          <span className="flex items-center gap-1.5 text-xs/5 text-fg-subtle">
            <span aria-hidden="true" className="size-2 rounded-full bg-accent" />
            Best value
          </span>
          <Headless.Field className="flex items-center gap-2.5">
            <Switch checked={onlyDiff} onChange={setOnlyDiff} />
            <Headless.Label className="text-sm/5 text-fg-muted select-none">Only differences</Headless.Label>
          </Headless.Field>
        </div>
      </div>

      {/* One horizontal scroller for the table; the page itself never scrolls sideways. */}
      {/* relative: sr-only spans in the cells are absolute, and must be clipped by this scroller, not the page. */}
      {colCount > 2 && (
        <p className="mt-3 text-xs text-fg-muted sm:hidden">Swipe to see more {canAdd ? 'or add a part' : 'parts'}.</p>
      )}
      <div
        className={cn(mobile.viewport, 'relative mt-5 overflow-x-auto overscroll-x-contain')}
        style={{ '--columns': Math.max(2, colCount) } as React.CSSProperties}
      >
        <table className="w-full min-w-max border-separate border-spacing-0 text-left tabular-nums sm:table-fixed">
          <caption className="sr-only">Specs side by side</caption>
          <colgroup>
            <col className="w-28 sm:w-44" />
            {Array.from({ length: colCount }, (_, i) => (
              <col key={i} className="w-[10.5rem] sm:w-auto" />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 bg-bg align-bottom">
                <span className="sr-only">Spec</span>
              </th>
              {products.map((p) => (
                <th key={p._id} scope="col" className="min-w-[10.5rem] px-3 pb-4 align-top font-normal sm:min-w-[12rem]">
                  <ProductHead product={p} onRemove={() => remove(p._id)} />
                </th>
              ))}
              {canAdd && (
                <th scope="col" className="min-w-[10.5rem] px-3 pb-4 align-top font-normal sm:min-w-[12rem]">
                  <NextLink
                    href={`/products/${meta.slug}`}
                    className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border-strong text-sm/5 font-medium text-fg-muted transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
                    Add {/^([aeiou]|AV\b)/i.test(categoryNoun(meta, 1)) ? 'an' : 'a'} {categoryNoun(meta, 1)}
                  </NextLink>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            <tr>
              <RowLabel label="Price" />
              {products.map((p) => {
                const price = displayPrice(p)
                const unit = priceUnit(p)
                const best = priceBest.has(p._id)
                return (
                  <td key={p._id} className="border-t border-border px-3 py-2.5 align-top">
                    <span className={cn('text-base/6 font-semibold whitespace-nowrap', best ? 'text-accent-ink' : 'text-fg')}>
                      {price === null ? <span className="text-sm font-normal text-fg-subtle">No price</span> : formatPrice(price, 'whole')}
                      {price !== null && unit && (
                        <span className="ml-1 text-xs font-normal text-fg-subtle">{unit === 'pair' ? 'per pair' : 'each'}</span>
                      )}
                      {best && <span className="sr-only"> (lowest)</span>}
                    </span>
                    <PriceSource p={p} hasPrice={price !== null} />
                  </td>
                )
              })}
              {canAdd && <td className="border-t border-border" />}
            </tr>
            {visible.map(({ row, differs, best }, i) => {
              const prevGroup = i > 0 ? visible[i - 1].row.group : null
              return (
                <Fragment key={row.id}>
                  {row.group !== prevGroup && row.group !== 'Key specs' && (
                    <tr>
                      <th
                        scope="rowgroup"
                        colSpan={1}
                        className="sticky left-0 z-10 bg-bg pt-8 pb-2 text-left text-sm/5 font-semibold text-fg"
                      >
                        {row.group}
                      </th>
                      <td colSpan={colCount} />
                    </tr>
                  )}
                  <SpecRow row={row} products={products} differs={differs} best={best} trailing={canAdd} />
                </Fragment>
              )
            })}
            {visible.length === 0 && (
              <tr>
                <td colSpan={colCount + 1} className="border-t border-border py-10 text-center text-sm/6 text-fg-muted">
                  These parts share every spec we list.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/** Where the price comes from: the cheapest store's mark and name, "MSRP", or nothing. */
function PriceSource({ p, hasPrice }: { p: LeanProduct; hasPrice: boolean }) {
  if (p.priceCount > 0 && p.bestRetailer) {
    const store = retailerInfo(p.bestRetailer, null, p.brand)
    return (
      <span className="mt-1 flex min-w-0 items-center gap-1.5 text-xs/4 text-fg-subtle">
        <RetailerMark info={store} size="xs" />
        <span className="truncate">{store.name}</span>
        {p.priceCount > 1 && <span className="shrink-0 tabular-nums">+{p.priceCount - 1}</span>}
      </span>
    )
  }
  return hasPrice ? <span className="mt-1 block text-xs/4 text-fg-subtle">MSRP, no store price</span> : <span className="mt-1 block text-xs/4 text-fg-subtle">Older model</span>
}

function RowLabel({ label, hint }: { label: string; hint?: string }) {
  return (
    <th scope="row" className="sticky left-0 z-10 border-t border-border bg-bg py-2.5 pr-3 text-left align-top text-[13px]/5 font-normal text-fg-muted">
      {hint ? (
        <Tooltip content={hint} side="top" align="start">
          <span tabIndex={0} className="rounded-sm underline decoration-fg-subtle/50 decoration-dotted underline-offset-[3px]">
            {label}
          </span>
        </Tooltip>
      ) : (
        label
      )}
    </th>
  )
}

function SpecRow({
  row,
  products,
  differs,
  best,
  trailing,
}: {
  row: CompareRow
  products: LeanProduct[]
  differs: boolean
  best: Set<string>
  trailing: boolean
}) {
  return (
    <tr className="transition-colors duration-150 hover:bg-raised/60">
      <RowLabel label={row.label} hint={row.hint} />
      {products.map((p) => {
        const isBest = best.has(p._id)
        return (
          <td
            key={p._id}
            className={cn(
              'border-t border-border px-3 py-2.5 align-top text-sm/5',
              isBest ? 'font-medium text-accent-ink' : differs ? 'text-fg' : 'text-fg-subtle'
            )}
          >
            <span className="inline-flex items-center gap-1.5">
              {isBest && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-accent" />}
              <CellValue product={p} column={{ ...row.column, align: 'left' }} />
              {isBest && <span className="sr-only">(best)</span>}
            </span>
          </td>
        )
      })}
      {trailing && <td className="border-t border-border" />}
    </tr>
  )
}

function ProductHead({ product: p, onRemove }: { product: LeanProduct; onRemove: () => void }) {
  const { brand, rest } = splitName(p)
  return (
    // inline-size containment: the photo's natural width must not widen the column.
    <div className="relative flex flex-col [contain:inline-size]">
      <div className="relative">
        <div className="overflow-hidden rounded-xl">
          <ProductImage src={p.imageUrl} alt={p.name} category={p.category} specs={p.specs} size="fill" className="aspect-[4/3]" priority />
        </div>
        {/* Tooltip wraps its trigger in a relative span, so the corner position lives out here. */}
        <div className="absolute top-1.5 right-1.5">
        <Tooltip content="Remove from compare" side="bottom" align="end">
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${p.name} from compare`}
            className="inline-flex size-7 items-center justify-center rounded-md border border-border-strong bg-panel text-fg-muted shadow-card transition-colors hover:bg-raised hover:text-fg"
          >
            <X aria-hidden="true" className="size-3.5" strokeWidth={2} />
          </button>
        </Tooltip>
        </div>
      </div>
      <NextLink href={productHref(p)} className="mt-3 line-clamp-2 text-sm/5 font-semibold text-fg hover:underline hover:decoration-fg-subtle hover:underline-offset-2">
        <span className="font-normal text-fg-muted">{brand}</span> {rest}
      </NextLink>
      <span className="mt-0.5 truncate font-mono text-[11px]/4 text-fg-subtle">{p.model}</span>
      <div className="mt-3">
        <AddToBuildButton product={p} size="sm" />
      </div>
    </div>
  )
}

function CompareSkeleton({ columns }: { columns: number }) {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Loading comparison</span>
      <div aria-hidden="true">
        <div className="flex justify-between">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-5 w-40" />
        </div>
        <div className="mt-5 grid gap-x-6 overflow-hidden" style={{ gridTemplateColumns: `7rem repeat(${columns}, minmax(10.5rem, 1fr))` }}>
          <div />
          {Array.from({ length: columns }, (_, i) => (
            <div key={i} className="pb-4">
              <Skeleton className="aspect-[4/3] w-full rounded-xl" />
              <Skeleton className="mt-3 h-4 w-4/5" />
              <Skeleton className="mt-1.5 h-3 w-1/2" />
              <Skeleton className="mt-3 h-8 w-[6.5rem] rounded-lg" />
            </div>
          ))}
          {Array.from({ length: 8 }, (_, r) => (
            <Fragment key={r}>
              <div className="border-t border-border py-3">
                <Skeleton className="h-3.5 w-20" />
              </div>
              {Array.from({ length: columns }, (_, i) => (
                <div key={i} className="border-t border-border py-3">
                  <Skeleton className="h-3.5 w-16" />
                </div>
              ))}
            </Fragment>
          ))}
        </div>
      </div>
    </div>
  )
}

export function CompareFallback() {
  return <CompareSkeleton columns={3} />
}

