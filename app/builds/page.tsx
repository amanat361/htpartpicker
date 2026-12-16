import { pageMetadata } from '@/lib/seo'
import type { Metadata } from 'next'
import { Suspense } from 'react'
import { BuildCardSkeleton } from '@/components/community/build-card'
import { Gallery } from '@/components/community/gallery'
import { LoadingRegion, Skeleton } from '@/components/ui/skeleton'

export const metadata: Metadata = pageMetadata({
  path: '/builds',
  title: 'Community builds',
  description: 'Home theater builds people published, with photos, prices and a compatibility check. Upvote, comment and clone.',
})

export default function BuildsPage() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-16 sm:px-6 lg:px-8 lg:pt-8">
      <h1 className="text-2xl/8 font-semibold tracking-[-0.02em] text-fg sm:text-3xl/9">Community builds</h1>
      <p className="mt-1 max-w-2xl text-sm/6 text-pretty text-fg-muted sm:text-base/7">
        Real systems with real prices. Clone one and make it yours.
      </p>
      <div className="mt-6">
        {/* The gallery reads its filters from the URL, so it renders inside a boundary. */}
        <Suspense fallback={<GallerySkeleton />}>
          <Gallery />
        </Suspense>
      </div>
    </div>
  )
}

function GallerySkeleton() {
  return (
    <LoadingRegion label="Loading builds">
      <div className="flex flex-col gap-3 lg:flex-row lg:justify-between">
        <Skeleton className="h-11 w-32 rounded-lg sm:h-9" />
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Skeleton className="h-11 rounded-lg sm:h-9 sm:w-48" />
          <Skeleton className="h-11 rounded-lg sm:h-9 sm:w-40" />
          <Skeleton className="col-span-2 h-11 rounded-lg sm:h-9 sm:w-64" />
        </div>
      </div>
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <BuildCardSkeleton key={i} />
        ))}
      </div>
    </LoadingRegion>
  )
}
