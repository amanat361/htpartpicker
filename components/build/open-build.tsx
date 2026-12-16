'use client'

import { useConvex, useConvexAuth } from 'convex/react'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { setCurrentBuildId } from '@/hooks/useCurrentBuild'
import { BuildSkeleton } from './build-page'
import { BuildToastPortal, showBuildToast } from './build-toast'

/**
 * /build/<id>: make one of your builds the current one, then show it at /build.
 *
 * The current-build query quietly falls back to the viewer's latest build for an id they don't
 * own, so check first: their own build opens for editing; someone else's viewable build goes to
 * its read-only /b/<shareId> page; anything else lands on /build with a toast saying why, and the
 * remembered build stays as it was.
 */
export function OpenBuild({ id }: { id: string }) {
  const router = useRouter()
  const convex = useConvex()
  const { isLoading: authLoading, isAuthenticated } = useConvexAuth()

  useEffect(() => {
    if (authLoading) return
    let cancelled = false
    void (async () => {
      if (isAuthenticated) {
        try {
          const mine = await convex.query(api.buildView.current, { preferredId: id })
          if (cancelled) return
          if (mine?.build._id === id) {
            setCurrentBuildId(id)
            router.replace('/build')
            return
          }
        } catch {
          // Treat as not ours and keep checking.
        }
      }
      let shareId: string | null = null
      try {
        const view = await convex.query(api.builds.get, { id: id as Id<'builds'> })
        shareId = view?.build.shareId ?? null
      } catch {
        // Not a build id at all.
      }
      if (cancelled) return
      if (shareId !== null) {
        router.replace(`/b/${shareId}`)
        return
      }
      showBuildToast({ message: 'That build was deleted or belongs to someone else', tone: 'err' })
      router.replace('/build')
    })()
    return () => {
      cancelled = true
    }
  }, [id, authLoading, isAuthenticated, convex, router])

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-28 sm:px-6 sm:pt-10 lg:px-8 lg:pb-20">
      <BuildSkeleton />
      <BuildToastPortal />
    </div>
  )
}
