'use client'

/** /build: the visitor's current build, editable. */
import { useMemo } from 'react'
import { Skeleton, LoadingRegion } from '@/components/ui/skeleton'
import { Price } from '@/components/ui/price'
import { useCurrentBuild, type CurrentBuild } from '@/hooks/useCurrentBuild'
import { SLOTS } from '@/lib/catalog/types'
import { cn } from '@/lib/ui/cn'
import { BuildHeader } from './build-header'
import { BuildToastPortal, errorMessage, showBuildToast } from './build-toast'
import { CompatPanel, verdictOf } from './compat-panel'
import { FactsStrip } from './facts-strip'
import { FirstRun, useFreshStart } from './first-run'
import { totalsOf, type BuildLine, type BuildWithLines } from './model'
import { SlotList, type SlotListActions } from './slot-list'
import { useCompat } from './use-compat'

export function BuildPage() {
  const current = useCurrentBuild()
  const fresh = useFreshStart()
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-28 sm:px-6 sm:pt-10 md:pb-16 lg:px-8">
      {current.build === undefined ? (
        <BuildSkeleton />
      ) : current.build === null ? (
        <FirstRun />
      ) : fresh ? (
        <FirstRun restart />
      ) : (
        <BuildEditor build={current.build} current={current} />
      )}
      <BuildToastPortal />
    </div>
  )
}

function BuildEditor({ build, current }: { build: BuildWithLines; current: CurrentBuild }) {
  const totals = useMemo(() => totalsOf(build.lines), [build.lines])
  const { issues, summary } = useCompat(build.layout, build.lines, build.room)

  const actions = useMemo<SlotListActions>(
    () => ({
      setQty(line: BuildLine, qty: number) {
        current.setQty(line.slot, line.product._id, qty).catch((e: unknown) => {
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
                  current.add(line.slot, line.product._id, line.qty).catch((e: unknown) => {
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

  return (
    <>
      <BuildHeader build={build} totals={totals} current={current} />
      <div className="mt-6 space-y-6">
        <CompatPanel issues={issues} lines={build.lines} empty={build.lines.length === 0} />
        <SlotList layout={build.layout} lines={build.lines} issues={issues} actions={actions} />
        <FactsStrip layout={build.layout} lines={build.lines} summary={summary} room={build.room} editable />
      </div>
      <MobileTotals total={totals.priced > 0 ? totals.total : null} parts={totals.parts} verdict={verdictOf(issues).severity} />
    </>
  )
}

/** Phones: the total stays in reach at the bottom. */
export function MobileTotals({
  total,
  parts,
  verdict,
  children,
}: {
  total: number | null
  parts: number
  verdict?: ReturnType<typeof verdictOf>['severity']
  children?: React.ReactNode
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border-strong bg-bg/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
      <div className="flex h-16 items-center gap-3 px-4">
        <div className="min-w-0 flex-1">
          <Price value={total} style="whole" className="block text-xl/7 font-semibold text-fg" emptyLabel="No prices yet" />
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

/** Mirrors the header, verdict and slot rows so nothing jumps when data lands. */
export function BuildSkeleton() {
  const rows = ['display', 'receiver', 'front', 'center', 'surround', 'height', 'subwoofer', 'source'] as const
  return (
    <LoadingRegion label="Loading your build">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Skeleton className="h-8 w-64 sm:h-9" />
          <div className="mt-3 flex items-center gap-3">
            <Skeleton className="h-9 w-40" />
            <Skeleton className="h-4 w-16" />
          </div>
        </div>
        <div className="flex flex-col gap-3 lg:items-end">
          <Skeleton className="h-9 w-36 max-md:hidden" />
          <div className="flex gap-2">
            <Skeleton className="h-9 w-28" />
            <Skeleton className="h-9 w-24" />
            <Skeleton className="h-9 w-9" />
          </div>
        </div>
      </div>
      <div className="mt-6 space-y-6">
        <Skeleton className="h-12 w-full rounded-xl" />
        <div>
          <div className="border-b border-border-strong py-2 max-md:hidden">
            <Skeleton className="h-3.5 w-24" />
          </div>
          {rows.map((s) => (
            <div key={s} className="flex items-center gap-3 border-b border-border py-3">
              <span className="w-36 shrink-0 text-sm/5 font-medium text-fg-subtle max-md:w-28">{SLOTS[s].label}</span>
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
    </LoadingRegion>
  )
}
