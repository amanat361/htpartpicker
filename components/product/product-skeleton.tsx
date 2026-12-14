import { LoadingRegion, Skeleton, SkeletonText } from '@/components/ui/skeleton'
import { PAGE_GRID, PAGE_WRAP } from './layout'

/** Mirrors the product page: breadcrumb, image + identity, price panel, spec sections, similar list. */
export function ProductSkeleton() {
  return (
    <LoadingRegion label="Loading product" className={PAGE_WRAP}>
      <div className="flex h-6 items-center gap-2">
        <Skeleton className="h-3.5 w-10" />
        <Skeleton className="h-3.5 w-24" />
      </div>

      <div className={PAGE_GRID}>
        <div className="grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-8 lg:col-start-1 lg:row-start-1">
          <Skeleton className="aspect-[4/3] w-full rounded-lg" />
          <div>
            <Skeleton className="h-4 w-16" />
            <Skeleton className="mt-2 h-8 w-4/5" />
            <div className="mt-3 flex gap-3">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-5 w-16" />
            </div>
            <SkeletonText lines={3} className="mt-6" />
            <div className="mt-5 space-y-2.5">
              <Skeleton className="h-3.5 w-3/5" />
              <Skeleton className="h-3.5 w-1/2" />
              <Skeleton className="h-3.5 w-2/3" />
            </div>
            <Skeleton className="mt-6 h-11 w-56 rounded-lg" />
          </div>
        </div>

        <div className="space-y-4 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:self-start">
          <div className="rounded-xl border border-border bg-panel p-4 shadow-card sm:p-5">
            <Skeleton className="h-8 w-32" />
            <Skeleton className="mt-2.5 h-3.5 w-48" />
            <Skeleton className="mt-5 h-10 w-full rounded-lg" />
            <div className="mt-5 space-y-3.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center justify-between">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-3.5 w-16" />
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-border bg-panel p-4 shadow-card sm:p-5">
            <Skeleton className="h-4 w-28" />
            <SkeletonText lines={2} className="mt-4" />
          </div>
        </div>

        <div className="lg:col-start-1">
          <Skeleton className="h-6 w-20" />
          <div className="mt-5 grid gap-x-12 gap-y-9 md:grid-cols-2">
            {[5, 6, 4, 3].map((rows, s) => (
              <div key={s}>
                <Skeleton className="h-4 w-24" />
                <div className="mt-4 space-y-3.5">
                  {Array.from({ length: rows }, (_, i) => (
                    <div key={i} className="flex items-center justify-between">
                      <Skeleton className="h-3.5 w-28" />
                      <Skeleton className="h-3.5 w-14" />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </LoadingRegion>
  )
}
