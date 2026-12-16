import { Skeleton } from '@/components/ui/skeleton'
import { Logo } from './logo'

/**
 * What paints while the auth provider resolves (normally a few ms): the header at its real
 * height with the logo in place, so nothing shifts when the live shell streams in.
 */
export function ShellFallback() {
  return (
    <div className="flex min-h-dvh flex-col" aria-busy="true">
      <HeaderFallback />
    </div>
  )
}

/**
 * The header at its real height with the logo in place. Routes with dynamic params paint this in
 * their static shell (the live header reads the pathname, known only per request).
 */
export function HeaderFallback() {
  return (
    <div className="border-b border-border bg-panel">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:px-6 lg:px-8">
        <span className="size-9 lg:hidden" />
        <Logo compact className="mr-4 xl:mr-6" />
        <div className="hidden items-center gap-3 lg:flex">
          {[100, 104, 112, 52, 56].map((w) => (
            <Skeleton key={w} className="h-4 rounded" style={{ width: w }} />
          ))}
        </div>
        <div className="flex-1" />
        <Skeleton className="hidden h-9 w-56 rounded-lg md:block xl:w-64" />
        <Skeleton className="h-9 w-[7.5rem] rounded-lg max-sm:w-[4.25rem]" />
      </div>
    </div>
  )
}
