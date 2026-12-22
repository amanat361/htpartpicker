'use client'

/** /b/<shareId>: a build anyone with the link can view and clone. */
import { useConvexAuth, useMutation, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { Copy, Link2, Lock, Pencil } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { Button } from '@/components/catalyst/button'
import { BuildRoom } from '@/components/room3d/build-room'
import { EmptyState } from '@/components/ui/empty-state'
import { Price } from '@/components/ui/price'
import { Skeleton, LoadingRegion } from '@/components/ui/skeleton'
import { api } from '@/convex/_generated/api'
import { setCurrentBuildId } from '@/hooks/useCurrentBuild'
import { useEnsureSession } from '@/lib/auth/client'
import { formatDate } from '@/lib/ui/format'
import { MobileTotals } from './build-page'
import { BuildToastPortal, errorMessage, showBuildToast } from './build-toast'
import { CompatPanel, verdictOf } from './compat-panel'
import { FactsStrip } from './facts-strip'
import { copyName, joinLines, layoutLabel, totalsOf } from './model'
import { copyText, shareUrl } from './share-dialog'
import { SlotList } from './slot-list'
import { useCompat } from './use-compat'

export function SharedBuild({ shareId }: { shareId: string }) {
  // Wait for auth: run signed out first and the owner of a private build briefly sees it as
  // deleted, and gets Clone instead of Edit.
  const { isLoading: authLoading } = useConvexAuth()
  const view = useQuery(api.buildView.shared, authLoading ? 'skip' : { shareId })
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-28 sm:px-6 sm:pt-10 lg:px-8 lg:pb-20">
      {view === undefined ? (
        <SharedSkeleton />
      ) : view === null ? (
        <EmptyState
          icon={Lock}
          title="This build isn’t available"
          description="Its owner made it private or deleted it."
          action={
            <Button href="/build" outline>
              Go to my build
            </Button>
          }
          className="py-24"
        />
      ) : (
        <SharedView view={view} />
      )}
      <BuildToastPortal />
    </div>
  )
}

type View = NonNullable<FunctionReturnType<typeof api.buildView.shared>>

function SharedView({ view }: { view: View }) {
  const router = useRouter()
  const ensureSession = useEnsureSession()
  const duplicate = useMutation(api.builds.duplicate)
  const [cloning, setCloning] = useState(false)
  const { build, isOwner, ownerName } = view
  const lines = useMemo(() => joinLines(build, view.products), [build, view.products])
  const totals = useMemo(() => totalsOf(lines), [lines])
  const { issues, summary } = useCompat(build.layout, lines, build.room)
  const title = build.title ?? build.name

  async function clone() {
    setCloning(true)
    try {
      await ensureSession()
      const { id } = await duplicate({ id: build._id, name: copyName(title) })
      setCurrentBuildId(id)
      showBuildToast({ message: 'Cloned to your builds' })
      router.push('/build')
    } catch (e) {
      showBuildToast({ message: errorMessage(e, 'Couldn’t clone this build. Try again.'), tone: 'err' })
      setCloning(false)
    }
  }

  function edit() {
    setCurrentBuildId(build._id)
    router.push('/build')
  }

  async function copyLink() {
    if (await copyText(shareUrl(build.shareId))) showBuildToast({ message: 'Link copied' })
    else showBuildToast({ message: 'Couldn’t copy. Copy the address bar instead.', tone: 'err' })
  }

  const primary = isOwner ? (
    <Button onClick={edit}>
      <Pencil data-slot="icon" />
      Edit build
    </Button>
  ) : (
    <Button onClick={() => void clone()} disabled={cloning}>
      <Copy data-slot="icon" />
      {cloning ? 'Cloning' : 'Clone this build'}
    </Button>
  )

  return (
    <>
      <header className="min-w-0">
        <h1 className="text-[1.75rem]/9 font-semibold tracking-[-0.025em] text-balance text-fg sm:text-4xl/11">{title}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm/6 text-fg-muted">
          {ownerName && (
            <>
              <span>
                by <span className="font-medium text-fg">{ownerName}</span>
              </span>
              <span aria-hidden="true" className="text-fg-subtle">
                ·
              </span>
            </>
          )}
          <span className="tabular-nums">{layoutLabel(build.layout)}</span>
          <span aria-hidden="true" className="text-fg-subtle">
            ·
          </span>
          <span className="tabular-nums">
            {totals.parts} {totals.parts === 1 ? 'part' : 'parts'}
          </span>
          <span aria-hidden="true" className="text-fg-subtle max-sm:hidden">
            ·
          </span>
          <span className="text-fg-subtle max-sm:hidden">Updated {formatDate(build.updatedAt)}</span>
        </p>
        {build.description && <p className="mt-3 max-w-2xl text-sm/6 text-pretty text-fg-muted">{build.description}</p>}
      </header>

      <div className="mt-8 grid gap-8 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-10">
          {lines.length === 0 ? (
            <p className="border-y border-border py-10 text-center text-sm/6 text-fg-muted">No parts in this build yet.</p>
          ) : (
            <>
              <BuildRoom layout={build.layout} lines={lines} room={build.room} />
              <SlotList layout={build.layout} lines={lines} issues={issues} />
            </>
          )}
          <FactsStrip layout={build.layout} lines={lines} summary={summary} room={build.room} editable={false} />
        </div>
        <aside aria-label="Summary" className="space-y-4 max-lg:order-first lg:sticky lg:top-20">
          <section aria-label="Total" className="rounded-xl border border-border bg-panel p-5 shadow-card max-lg:hidden">
            <p className="text-sm/5 text-fg-muted">Total</p>
            <Price
              value={totals.priced > 0 ? totals.total : null}
              style="whole"
              className="mt-1 block text-4xl/10 font-semibold tracking-[-0.03em] text-fg"
              emptyLabel="No prices yet"
            />
            <div className="mt-5 grid gap-2">
              {primary}
              <Button outline onClick={() => void copyLink()}>
                <Link2 data-slot="icon" />
                Copy link
              </Button>
            </div>
          </section>
          <CompatPanel issues={issues} lines={lines} empty={lines.length === 0} />
          <div className="lg:hidden">
            <Button outline onClick={() => void copyLink()}>
              <Link2 data-slot="icon" />
              Copy link
            </Button>
          </div>
        </aside>
      </div>

      <MobileTotals total={totals.priced > 0 ? totals.total : null} parts={totals.parts} verdict={verdictOf(issues).severity} until="lg">
        {primary}
      </MobileTotals>
    </>
  )
}

function SharedSkeleton() {
  return (
    <LoadingRegion label="Loading build">
      <Skeleton className="h-8 w-72 sm:h-9" />
      <Skeleton className="mt-3 h-4 w-48" />
      <div className="mt-8 space-y-6">
        <Skeleton className="h-12 w-full rounded-xl" />
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 border-b border-border pb-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="size-10" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  )
}
