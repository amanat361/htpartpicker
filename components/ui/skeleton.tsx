import { cn } from '@/lib/ui/cn'

/**
 * A placeholder block that mimics the real layout while data loads. Size it like the content it
 * stands in for. Shimmer is disabled under reduced motion by the global rule.
 */
export function Skeleton({ className, ...props }: React.ComponentPropsWithoutRef<'div'>) {
  return (
    <div
      aria-hidden="true"
      {...props}
      className={cn(
        'animate-shimmer rounded-md bg-[linear-gradient(90deg,color-mix(in_oklch,var(--color-fg)_7%,transparent)_0%,color-mix(in_oklch,var(--color-fg)_12%,transparent)_50%,color-mix(in_oklch,var(--color-fg)_7%,transparent)_100%)] bg-[length:200%_100%]',
        className
      )}
    />
  )
}

/** Lines of text-height skeletons; the last line is shorter, like a real paragraph. */
export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div aria-hidden="true" className={cn('space-y-2', className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn('h-3.5', i === lines - 1 && lines > 1 ? 'w-3/5' : 'w-full')} />
      ))}
    </div>
  )
}

/** Accessible wrapper: announces loading once, hides the shapes from screen readers. */
export function LoadingRegion({
  label = 'Loading',
  className,
  children,
}: {
  label?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  )
}
