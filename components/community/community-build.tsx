'use client'

/**
 * /b/<shareId> with the community layer. A public build shows its title, author, photos,
 * description, votes and comments around the read-only parts list and compatibility verdict.
 * Unlisted builds (and private ones the owner opens) fall through to the plain shared view.
 *
 * `buildView.shared` is subscribed here and again inside <SharedBuild>; the Convex client
 * dedupes identical subscriptions, so the fall-through costs nothing.
 */
import { useConvexAuth, useMutation, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { Copy, Link2, MessageSquare, Pencil } from 'lucide-react'
import NextLink from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { Button } from '@/components/catalyst/button'
import { BuildRoom } from '@/components/room3d/build-room'
import { MobileTotals } from '@/components/build/build-page'
import { BuildToastPortal, errorMessage, showBuildToast } from '@/components/build/build-toast'
import { CompatPanel, verdictOf } from '@/components/build/compat-panel'
import { FactsStrip } from '@/components/build/facts-strip'
import { joinLines, layoutLabel, totalsOf } from '@/components/build/model'
import { copyText, shareUrl } from '@/components/build/share-dialog'
import { SharedBuild } from '@/components/build/shared-build'
import { SlotList } from '@/components/build/slot-list'
import { useCompat } from '@/components/build/use-compat'
import { Price } from '@/components/ui/price'
import { LoadingRegion, Skeleton } from '@/components/ui/skeleton'
import { UserAvatar } from '@/components/shell/user-avatar'
import { api } from '@/convex/_generated/api'
import { setCurrentBuildId } from '@/hooks/useCurrentBuild'
import { useEnsureSession } from '@/lib/auth/client'
import { Comments } from './comments'
import { fullDate, humanTime } from './model'
import { PhotoGallery } from './photo-gallery'
import { PublishBuildButton } from './publish-dialog'
import { StaffBadge } from './staff-badge'
import { VoteButton } from './vote-button'

export function CommunityBuild({ shareId }: { shareId: string }) {
  const { isLoading: authLoading } = useConvexAuth()
  const view = useQuery(api.buildView.shared, authLoading ? 'skip' : { shareId })
  const community = useQuery(api.community.getPublic, authLoading ? 'skip' : { shareId })

  // Not public (or gone): the plain shared view handles unlisted, private and missing builds.
  if (view === null || (view !== undefined && view.build.visibility !== 'public')) {
    return <SharedBuild shareId={shareId} />
  }
  if (view === undefined || community === undefined) {
    return (
      <Page>
        <PublishedSkeleton />
      </Page>
    )
  }
  if (community === null) return <SharedBuild shareId={shareId} />
  return (
    <Page>
      <PublishedView view={view} community={community} />
    </Page>
  )
}

function Page({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-28 sm:px-6 sm:pt-10 md:pb-16 lg:px-8">
      {children}
      <BuildToastPortal />
    </div>
  )
}

type View = NonNullable<FunctionReturnType<typeof api.buildView.shared>>
type Community = NonNullable<FunctionReturnType<typeof api.community.getPublic>>

function PublishedView({ view, community }: { view: View; community: Community }) {
  const router = useRouter()
  const ensureSession = useEnsureSession()
  const duplicate = useMutation(api.builds.duplicate)
  const [cloning, setCloning] = useState(false)
  const { build } = view
  const isOwner = view.isOwner
  const lines = useMemo(() => joinLines(build, view.products), [build, view.products])
  const totals = useMemo(() => totalsOf(lines), [lines])
  const { issues, summary } = useCompat(build.layout, lines, build.room)

  async function clone() {
    setCloning(true)
    try {
      await ensureSession()
      const { id } = await duplicate({ id: build._id })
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

  const vote = (
    <VoteButton
      buildId={build._id}
      shareId={build.shareId}
      voted={community.viewerVoted}
      count={community.voteCount}
      viewer={community.viewer}
      canVoteAt={community.viewerCanVoteAt}
      isOwner={isOwner}
    />
  )

  return (
    <>
      <nav aria-label="Breadcrumb" className="text-sm/5 text-fg-subtle">
        <NextLink href="/builds" className="rounded transition-colors hover:text-fg">
          Community builds
        </NextLink>
      </nav>

      <header className="mt-2 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl/8 font-semibold tracking-[-0.02em] text-balance text-fg sm:text-[1.75rem]/9">{community.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm/6 text-fg-muted">
            <span className="inline-flex min-w-0 items-center gap-2">
              {community.author.avatarUrl && (
                <UserAvatar name={community.author.name} src={community.author.avatarUrl} className="size-6 text-[10px]" />
              )}
              <span className="truncate">
                by <span className="font-medium text-fg">{community.author.name}</span>
              </span>
              {community.author.isStaff && <StaffBadge />}
            </span>
            <Dot />
            <span className="tabular-nums">{layoutLabel(build.layout)}</span>
            <Dot />
            <span className="tabular-nums">
              {totals.parts} {totals.parts === 1 ? 'part' : 'parts'}
            </span>
            <Dot />
            <time dateTime={new Date(community.publishedAt).toISOString()} title={fullDate(community.publishedAt)}>
              {humanTime(community.publishedAt)}
            </time>
          </div>
        </div>
        <div className="flex flex-col gap-3 lg:items-end">
          <Price
            value={totals.priced > 0 ? totals.total : null}
            style="whole"
            className="text-[2rem]/9 font-semibold tracking-[-0.02em] text-fg max-md:hidden"
            emptyLabel="No prices yet"
          />
          <div className="flex flex-wrap items-center gap-2">
            {vote}
            <Button outline href="#comments">
              <MessageSquare data-slot="icon" />
              <span className="tabular-nums">{community.commentCount}</span>
              <span className="sr-only">{community.commentCount === 1 ? 'comment' : 'comments'}</span>
            </Button>
            <Button outline onClick={() => void copyLink()}>
              <Link2 data-slot="icon" />
              Copy link
            </Button>
            {isOwner && <PublishBuildButton buildId={build._id} />}
            <span className="max-md:hidden">{primary}</span>
          </div>
        </div>
      </header>

      {(community.photos.length > 0 || community.description) && (
        <div className="mt-6 space-y-5">
          <PhotoGallery photos={community.photos} title={community.title} />
          {community.description && (
            <p className="max-w-3xl text-[0.9375rem]/7 text-pretty whitespace-pre-line text-fg-muted">{community.description}</p>
          )}
        </div>
      )}

      <div className="mt-8 space-y-6">
        {lines.length > 0 && <BuildRoom layout={build.layout} lines={lines} room={build.room} />}
        <CompatPanel issues={issues} lines={lines} empty={lines.length === 0} />
        {lines.length === 0 ? (
          <p className="border-y border-border py-10 text-center text-sm/6 text-fg-muted">No parts in this build.</p>
        ) : (
          <SlotList layout={build.layout} lines={lines} issues={issues} />
        )}
        <FactsStrip layout={build.layout} lines={lines} summary={summary} room={build.room} editable={false} />
      </div>

      <div className="mt-12 border-t border-border pt-8">
        <Comments buildId={build._id} count={community.commentCount} viewer={community.viewer} />
      </div>

      <MobileTotals total={totals.priced > 0 ? totals.total : null} parts={totals.parts} verdict={verdictOf(issues).severity}>
        {primary}
      </MobileTotals>
    </>
  )
}

function Dot() {
  return (
    <span aria-hidden="true" className="text-fg-subtle">
      ·
    </span>
  )
}

function PublishedSkeleton() {
  return (
    <LoadingRegion label="Loading build">
      <Skeleton className="h-4 w-36" />
      <Skeleton className="mt-3 h-8 w-80 max-w-full sm:h-9" />
      <Skeleton className="mt-3 h-4 w-64" />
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
