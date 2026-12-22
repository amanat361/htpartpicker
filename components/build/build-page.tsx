'use client'

/** /build: the visitor's current build, editable. */
import { ChevronRight, CircleCheck } from 'lucide-react'
import { useMemo } from 'react'
import { Button } from '@/components/catalyst/button'
import { Skeleton, LoadingRegion } from '@/components/ui/skeleton'
import { Price } from '@/components/ui/price'
import { useCurrentBuild, type CurrentBuild } from '@/hooks/useCurrentBuild'
import { SLOTS, type Slot } from '@/lib/catalog/types'
import { formatPrice } from '@/lib/ui/format'
import { cn } from '@/lib/ui/cn'
import { BuildHeader } from './build-header'
import { BuildToastPortal, errorMessage, showBuildToast } from './build-toast'
import { CompatPanel, verdictOf } from './compat-panel'
import { FactsStrip } from './facts-strip'
import { FirstRun } from './first-run'
import { useFreshStart } from './start-empty'
import { chooseHref, chooseLabel, totalsOf, type BuildLine, type BuildWithLines, type Totals } from './model'
import { useOwned } from './owned'
import { nextEmptySlot, SlotList, type SlotListActions } from './slot-list'
import { useCompat } from './use-compat'

export function BuildPage() {
  const current = useCurrentBuild()
  const fresh = useFreshStart()
  if (current.build === null) return <FirstRun />
  if (current.build !== undefined && fresh) return <FirstRun restart />
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-28 sm:px-6 sm:pt-10 lg:px-8 lg:pb-20">
      {current.build === undefined ? <BuildSkeleton /> : <BuildEditor build={current.build} current={current} />}
      <BuildToastPortal />
    </div>
  )
}

function BuildEditor({ build, current }: { build: BuildWithLines; current: CurrentBuild }) {
  const totals = useMemo(() => totalsOf(build.lines), [build.lines])
  const { issues, summary } = useCompat(build.layout, build.lines, build.room)
  const owned = useOwned(build._id, build.lines, build.notes)
  const next = nextEmptySlot(build.layout, build.lines)

  const actions = useMemo<SlotListActions>(
    () => ({
      setQty(line: BuildLine, qty: number) {
        current.setQty(line.slot, line.product._id, qty).catch((e: unknown) => {
          showBuildToast({ message: errorMessage(e), tone: 'err' })
        })
      },
      setFinish(line: BuildLine, finish: string) {
        current.setFinish(line.slot, line.product._id, finish).catch((e: unknown) => {
          showBuildToast({ message: errorMessage(e), tone: 'err' })
        })
      },
      remove(line: BuildLine) {
        current
          .remove(line.slot, line.product._id)
          .then(() =>
            showBuildToast({
              message: `Removed ${line.product.name}`,
              action: {
                label: 'Undo',
                onClick: () => {
                  current.add(line.slot, line.product._id, line.qty, line.finish).catch((e: unknown) => {
                    showBuildToast({ message: errorMessage(e), tone: 'err' })
                  })
                },
              },
            })
          )
          .catch((e: unknown) => showBuildToast({ message: errorMessage(e), tone: 'err' }))
      },
    }),
    [current]
  )

  const total = totals.priced > 0 ? totals.total : totals.parts === 0 ? 0 : null
  const toBuy = total === null ? null : Math.max(total - owned.value, 0)

  return (
    <>
      <BuildHeader build={build} totals={totals} current={current} />
      <div className="mt-8 grid gap-8 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-10">
          <SlotList layout={build.layout} lines={build.lines} issues={issues} actions={actions} owned={owned} />
          <FactsStrip layout={build.layout} lines={build.lines} summary={summary} room={build.room} editable />
        </div>
        <aside aria-label="Summary" className="space-y-4 max-lg:order-first lg:sticky lg:top-20">
          <SummaryCard total={total} toBuy={toBuy} totals={totals} ownedValue={owned.value} ownedCount={owned.count} next={next} />
          <CompatPanel issues={issues} lines={build.lines} empty={build.lines.length === 0} />
        </aside>
      </div>
      <MobileTotals
        total={toBuy}
        parts={totals.parts}
        verdict={verdictOf(issues).severity}
        label={owned.count > 0 ? 'to buy' : undefined}
        until="lg"
      >
        {next && (
          <Button href={chooseHref(next)} className="max-w-[55%]">
            <span className="truncate">{chooseLabel(next)}</span>
          </Button>
        )}
      </MobileTotals>
    </>
  )
}

/** The total, what's left to buy when some gear is owned, and the one next step. */
function SummaryCard({
  total,
  toBuy,
  totals,
  ownedValue,
  ownedCount,
  next,
}: {
  total: number | null
  toBuy: number | null
  totals: Totals
  ownedValue: number
  ownedCount: number
  next: Slot | null
}) {
  return (
    <section aria-label="Total" className="rounded-xl border border-border bg-panel p-5 shadow-card max-lg:hidden">
      <p className="text-sm/5 text-fg-muted">{ownedCount > 0 ? 'To buy' : 'Total'}</p>
      <Price
        value={toBuy}
        style="whole"
        className="mt-1 block text-4xl/10 font-semibold tracking-[-0.03em] text-fg"
        emptyLabel="No prices yet"
      />
      <p className="mt-1 text-sm/5 text-fg-subtle tabular-nums">
        {totals.parts} {totals.parts === 1 ? 'part' : 'parts'}
        {totals.unpriced > 0 && `, ${totals.unpriced} without a price`}
      </p>
      {ownedCount > 0 && (
        <dl className="mt-4 space-y-1.5 border-t border-border pt-4 text-sm/5">
          <div className="flex justify-between gap-3">
            <dt className="text-fg-muted">All parts</dt>
            <dd>
              <Price value={total} style="whole" className="text-fg" />
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-fg-muted">
              Already owned <span className="text-fg-subtle tabular-nums">({ownedCount})</span>
            </dt>
            <dd className="text-ok tabular-nums">−{formatPrice(ownedValue, 'whole')}</dd>
          </div>
        </dl>
      )}
      <div className="mt-5">
        {next ? (
          <Button href={chooseHref(next)} className="w-full">
            {chooseLabel(next)}
            <ChevronRight data-slot="icon" />
          </Button>
        ) : (
          <p className="flex items-center gap-2 text-sm/5 font-medium text-fg">
            <CircleCheck aria-hidden="true" className="size-4 text-ok" strokeWidth={2} />
            Every slot in the layout is filled
          </p>
        )}
      </div>
    </section>
  )
}

/** Phones: the total and the next step stay in reach at the bottom. */
export function MobileTotals({
  total,
  parts,
  verdict,
  label,
  until = 'md',
  children,
}: {
  total: number | null
  parts: number
  verdict?: ReturnType<typeof verdictOf>['severity']
  /** Says what the total is when it isn't everything ("to buy"). */
  label?: string
  /** The widest screen the bar shows on; above it the page shows its own total. */
  until?: 'md' | 'lg'
  children?: React.ReactNode
}) {
  return (
    <div className={cn('fixed inset-x-0 bottom-0 z-30 border-t border-border bg-panel/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl', until === 'md' ? 'md:hidden' : 'lg:hidden')}>
      <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-4 sm:px-6">
        <div className="min-w-0 flex-1">
          <span className="flex items-baseline gap-1.5">
            <Price value={total} style="whole" className="text-xl/7 font-semibold tracking-[-0.02em] text-fg" emptyLabel="No prices yet" />
            {label && <span className="text-xs/4 text-fg-muted">{label}</span>}
          </span>
          <span className="flex items-center gap-1.5 text-xs/4 text-fg-muted tabular-nums">
            {parts} {parts === 1 ? 'part' : 'parts'}
            {verdict && verdict !== 'ok' && verdict !== 'note' && parts > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className={cn(verdict === 'error' ? 'text-err' : 'text-warn')}>
                  {verdict === 'error' ? 'Has problems' : 'Things to check'}
                </span>
              </>
            )}
          </span>
        </div>
        {children}
      </div>
    </div>
  )
}

/** Mirrors the header, list and summary so nothing jumps when data lands. */
export function BuildSkeleton() {
  const rows = ['display', 'receiver', 'front', 'center', 'surround', 'height', 'subwoofer', 'source'] as const
  return (
    <LoadingRegion label="Loading your build">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Skeleton className="h-8 w-64 sm:h-9" />
          <Skeleton className="mt-3 h-4 w-48" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-9" />
        </div>
      </div>
      <div className="mt-8 grid gap-8 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          <div className="pb-2 max-md:hidden">
            <Skeleton className="h-3.5 w-10" />
          </div>
          <div className="border-t border-border">
            {rows.map((s) => (
              <div key={s} className="flex items-center gap-3 border-b border-border py-3.5">
                <span className="w-32 shrink-0 text-sm/5 font-medium text-fg-subtle lg:w-36">{SLOTS[s].label}</span>
                <Skeleton className="size-10 shrink-0" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-3/5 max-w-72" />
                  <Skeleton className="h-3.5 w-2/5 max-w-44" />
                </div>
                <Skeleton className="h-4 w-16 max-sm:hidden" />
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-4 max-lg:order-first">
          <Skeleton className="h-52 w-full rounded-xl max-lg:hidden" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      </div>
    </LoadingRegion>
  )
}
