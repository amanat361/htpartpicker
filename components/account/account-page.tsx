'use client'

import { useConvexAuth, useMutation, useQuery } from 'convex/react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { FolderOpen, Plus } from 'lucide-react'
import { Button } from '@/components/catalyst/button'
import { BuildToastPortal, errorMessage, showBuildToast } from '@/components/build/build-toast'
import { setCurrentBuildId } from '@/hooks/useCurrentBuild'
import { initialsFor } from '@/components/shell/use-viewer'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/convex/_generated/api'
import { pluralize } from '@/lib/ui/format'
import { BuildsSkeleton, MyBuilds } from './my-builds'
import { ProfilePanel } from './profile-panel'

const WRAP = 'mx-auto w-full max-w-7xl px-4 pt-8 pb-24 sm:px-6 sm:pt-12 lg:px-8'

/**
 * /account. Accounts see their builds and profile. Anonymous visitors (a silent session made on
 * their first save) see their builds too, with one prompt to sign up and keep them. Visitors
 * with no session yet get the sign-in choice.
 */
export function AccountPage() {
  const { isLoading, isAuthenticated } = useConvexAuth()
  const viewer = useQuery(api.users.viewer, isAuthenticated ? {} : 'skip')
  const builds = useQuery(api.builds.listMine, isAuthenticated ? {} : 'skip')

  if (isLoading || (isAuthenticated && viewer === undefined)) return <AccountSkeleton />

  if (!isAuthenticated || viewer === null || viewer === undefined) {
    return (
      <div className={WRAP}>
        <EmptyState
          icon={FolderOpen}
          title="Sign in to see your builds"
          description="Or start a build now. It saves on this browser, and signing up later keeps it."
          action={
            <div className="flex flex-col-reverse items-center gap-3 sm:flex-row">
              <Button plain href="/build">
                Start a build
              </Button>
              <Button href="/signin">Sign in</Button>
            </div>
          }
          className="py-24"
        />
      </div>
    )
  }

  const anonymous = viewer.isAnonymous || viewer.merged
  const count = builds?.length

  return (
    <div className={WRAP}>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
        {!anonymous && (
          <span
            aria-hidden="true"
            className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-raised text-base font-semibold text-fg ring-1 ring-border-strong"
          >
            {initialsFor(viewer.displayName, viewer.email)}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl/8 font-semibold tracking-[-0.025em] text-fg sm:text-3xl/9">
            {anonymous ? 'My builds' : (viewer.displayName ?? viewer.email ?? 'Account')}
          </h1>
          {!anonymous && viewer.displayName && viewer.email && (
            <p className="truncate text-sm/6 text-fg-muted">{viewer.email}</p>
          )}
        </div>
      </header>

      {anonymous && (
        <div className="mt-6 flex flex-col gap-4 rounded-xl bg-accent-soft px-4 py-4 sm:flex-row sm:items-center sm:px-5">
          <div className="min-w-0 flex-1">
            <p className="text-sm/6 font-medium text-fg">Sign up to keep these builds</p>
            <p className="text-sm/6 text-fg-muted">
              They live on this browser for now and are lost after 90 days away. An account keeps them on every device.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button plain href="/signin?next=%2Faccount">
              Sign in
            </Button>
            <Button href="/signup?next=%2Faccount">Create account</Button>
          </div>
        </div>
      )}

      <div className={anonymous ? 'mt-10' : 'mt-10 grid gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,1fr)_20rem]'}>
        <section aria-labelledby="builds-heading" className="min-w-0">
          <div className="flex items-end justify-between gap-4 border-b border-border pb-3">
            <h2 id="builds-heading" className="text-base/7 font-semibold tracking-tight text-fg">
              {anonymous ? 'On this browser' : 'My builds'}
              {count !== undefined && count > 0 && (
                <span className="ml-2 text-sm font-normal text-fg-subtle tabular-nums">{pluralize(count, 'build')}</span>
              )}
            </h2>
            {count !== undefined && count > 0 && (
              <NewBuildButton />
            )}
          </div>
          <div className="mt-1">
            <MyBuilds builds={builds} />
          </div>
        </section>

        {!anonymous && (
          <aside>
            <ProfilePanel email={viewer.email} displayName={viewer.displayName} />
          </aside>
        )}
      </div>
      <BuildToastPortal />
    </div>
  )
}

/** Start an empty build, make it current and open it. */
function NewBuildButton() {
  const create = useMutation(api.builds.create)
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  return (
    <Button
      outline
      className="shrink-0"
      disabled={busy}
      onClick={() => {
        setBusy(true)
        void create({})
          .then(({ id }) => {
            setCurrentBuildId(id)
            router.push('/build')
          })
          .catch((e: unknown) => {
            showBuildToast({ message: errorMessage(e), tone: 'err' })
            setBusy(false)
          })
      }}
    >
      <Plus data-slot="icon" />
      New build
    </Button>
  )
}

export function AccountSkeleton() {
  return (
    <div className={WRAP} role="status" aria-label="Loading your account">
      <div className="flex items-center gap-4">
        <Skeleton className="size-12 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-3.5 w-36" />
        </div>
      </div>
      <div className="mt-10 grid gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div>
          <div className="border-b border-border pb-3">
            <Skeleton className="h-5 w-28" />
          </div>
          <div className="mt-1">
            <BuildsSkeleton />
          </div>
        </div>
        <div>
          <Skeleton className="h-5 w-16" />
          <Skeleton className="mt-3 h-72 rounded-xl" />
        </div>
      </div>
    </div>
  )
}
