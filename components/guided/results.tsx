'use client'

/**
 * The suggested build: three price levels to switch between, then every part with its reasons. One
 * plan on screen at a time, so there is one list to read and one button to press.
 */
import { CircleCheck, Info, TriangleAlert } from 'lucide-react'
import NextLink from 'next/link'
import { layoutDescription, layoutLabel, type LeanProduct } from '@/components/build/model'
import { ProductThumb } from '@/components/build/parts'
import { Button } from '@/components/catalyst/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Price } from '@/components/ui/price'
import { LoadingRegion, Skeleton } from '@/components/ui/skeleton'
import { lineUnits } from '@/lib/build/cost'
import { SLOTS, type Slot } from '@/lib/catalog/types'
import type { GuidedResult, PlanKey, PlanLine, PlanOption } from '@/lib/guided/types'
import { cn } from '@/lib/ui/cn'
import { formatPrice } from '@/lib/ui/format'

type Option = PlanOption<LeanProduct>
type Line = PlanLine<LeanProduct>

const SLOT_ORDER: Slot[] = ['display', 'screen', 'receiver', 'amplifier', 'soundbar', 'front', 'center', 'surround', 'rear', 'height', 'subwoofer', 'source']
const usd = (n: number) => formatPrice(n, 'whole') ?? ''
const LEVELS: Record<PlanKey, string> = { value: 'Spend less', balanced: 'On budget', stretch: 'Spend more' }

export function Results({
  result,
  shown,
  onShow,
  busy,
  stale,
  onUse,
}: {
  result: GuidedResult<LeanProduct>
  shown: PlanKey
  onShow: (key: PlanKey) => void
  busy: boolean
  /** A newer result is being worked out: keep this one on screen, dimmed. */
  stale: boolean
  onUse: (o: Option) => void
}) {
  const { options } = result
  if (options.length === 0) {
    return <EmptyState icon={TriangleAlert} title="Nothing fits those answers" description="Raise the budget, or set Screen to Either and Speakers to Pick for me." />
  }
  const current = options.find((o) => o.key === shown) ?? options.find((o) => o.key === 'balanced') ?? options[0]!
  const lines = SLOT_ORDER.flatMap((slot) => current.lines.filter((l) => l.slot === slot))
  const warnings = current.issues.filter((i) => i.severity === 'error' || i.severity === 'warning')

  return (
    <div className={cn('transition-opacity duration-150', stale && 'opacity-60')} aria-busy={stale}>
      <div role="tablist" aria-label="Price level" className="grid grid-cols-3 rounded-xl bg-fg/6 p-1">
        {options.map((o) => {
          const active = o.key === current.key
          return (
            <button
              key={o.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onShow(o.key)}
              className={cn(
                'rounded-lg px-3 py-2 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent sm:px-4',
                active ? 'bg-panel shadow-card dark:bg-border-strong' : 'hover:bg-fg/5'
              )}
            >
              <span className={cn('block text-xs/5', active ? 'text-fg-muted' : 'text-fg-subtle')}>{LEVELS[o.key]}</span>
              <span className={cn('block text-lg/6 font-semibold tracking-[-0.02em] tabular-nums sm:text-xl/7', active ? 'text-fg' : 'text-fg-muted')}>
                {usd(o.total)}
              </span>
            </button>
          )
        })}
      </div>

      {result.floor !== null && (
        <p className="mt-4 flex items-start gap-2.5 text-sm/6 text-fg-muted">
          <Info aria-hidden="true" className="mt-1 size-4 shrink-0 text-info" strokeWidth={2} />
          <span>
            A full system like this starts at <span className="font-medium text-fg tabular-nums">{usd(result.floor)}</span>.
          </span>
        </p>
      )}

      <div className="mt-6 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-lg/6 font-semibold tracking-[-0.01em] text-fg">
            {layoutLabel(current.layout)} {current.displayKind === 'tv' ? 'with a TV' : 'with a projector'}
          </p>
          <p className="mt-0.5 text-sm/5 text-fg-muted">{layoutDescription(current.layout)}</p>
        </div>
        <Button onClick={() => onUse(current)} disabled={busy} className="shrink-0 max-sm:hidden">
          {busy ? 'Making your build' : 'Use this build'}
        </Button>
      </div>

      <ul className="mt-4 divide-y divide-border border-y border-border">
        {lines.map((line) => (
          <PartRow key={`${line.slot}:${line.product._id}`} line={line} />
        ))}
      </ul>

      <ul className="mt-4 space-y-2 text-sm/6 text-fg-muted">
        {warnings.length === 0 && (
          <li className="flex gap-2.5">
            <CircleCheck aria-hidden="true" className="mt-1 size-4 shrink-0 text-ok" strokeWidth={2} />
            These parts work together
          </li>
        )}
        {warnings.map((i) => (
          <li key={i.id} className="flex gap-2.5">
            <TriangleAlert aria-hidden="true" className="mt-1 size-4 shrink-0 text-warn" strokeWidth={2} />
            <span>
              <span className="font-medium text-fg">{i.title}.</span> {i.detail}
            </span>
          </li>
        ))}
        {current.notes.map((n) => (
          <li key={n} className="flex gap-2.5">
            <Info aria-hidden="true" className="mt-1 size-4 shrink-0 text-info" strokeWidth={2} />
            {n}
          </li>
        ))}
      </ul>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border-strong bg-panel/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:hidden">
        <Button onClick={() => onUse(current)} disabled={busy} className="w-full">
          {busy ? 'Making your build' : `Use this ${usd(current.total)} build`}
        </Button>
      </div>
    </div>
  )
}

function PartRow({ line }: { line: Line }) {
  const { product } = line
  const units = lineUnits(line)
  const pairs = product.category === 'speaker' && product.specs.soldAs === 'pair'
  const count = line.qty > 1 ? (pairs ? `${units} ${units === 1 ? 'pair' : 'pairs'}` : `×${line.qty}`) : null
  return (
    <li className="flex items-start gap-4 py-4">
      <ProductThumb product={product} className="shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-xs/4 text-fg-subtle">{SLOTS[line.slot].label}</p>
        <NextLink
          href={`/product/${product.slug}`}
          className="mt-0.5 block text-[15px]/5 font-medium text-pretty text-fg hover:underline hover:decoration-fg-subtle hover:underline-offset-2"
        >
          {product.name}
        </NextLink>
        {line.why.length > 0 && <p className="mt-1 text-sm/5 text-pretty text-fg-muted">{line.why.slice(0, 2).join('. ')}</p>}
      </div>
      <div className="shrink-0 text-right">
        {line.owned ? (
          <span className="text-sm/5 font-medium text-ok">Owned</span>
        ) : (
          <Price value={line.cost} style="whole" className="block text-[15px]/5 font-medium text-fg" />
        )}
        {count && <span className="mt-0.5 block text-xs/4 text-fg-subtle tabular-nums">{count}</span>}
      </div>
    </li>
  )
}

/** Mirrors the loaded plan so nothing jumps when it lands. */
export function ResultsSkeleton() {
  return (
    <LoadingRegion label="Putting your build together">
      <Skeleton className="h-16 w-full rounded-xl" />
      <div className="mt-6 flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-9 w-32 rounded-lg max-sm:hidden" />
      </div>
      <div className="mt-4 divide-y divide-border border-y border-border">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="flex items-start gap-4 py-4">
            <Skeleton className="size-12 shrink-0 rounded-md" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="h-3.5 w-3/5" />
            </div>
            <Skeleton className="h-4 w-14" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  )
}
