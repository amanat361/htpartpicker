'use client'

import { ListChecks } from 'lucide-react'
import NextLink from 'next/link'
import { cn } from '@/lib/ui/cn'
import { formatPrice } from '@/lib/ui/format'
import { useBuildSummary } from './use-build-summary'

/**
 * "My build" in the header: item count and running total. Holds the same width while loading so
 * the header never shifts. Reads `useBuildSummary()`, which phase 3 wires to the real build.
 */
export function MyBuildButton({ className }: { className?: string }) {
  const { itemCount, total, href, isLoading } = useBuildSummary()
  const empty = itemCount === 0
  const totalText = formatPrice(total, 'whole')
  const label = empty
    ? 'My build, no parts yet'
    : `My build, ${itemCount} ${itemCount === 1 ? 'part' : 'parts'}${totalText ? `, ${totalText}` : ''}`

  return (
    <NextLink
      href={href}
      aria-label={label}
      className={cn(
        'group inline-flex h-9 items-center gap-2 rounded-lg border border-border-strong bg-panel pr-1.5 pl-2.5 text-sm font-medium text-fg shadow-card transition-colors duration-150',
        'hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        className
      )}
    >
      <ListChecks aria-hidden="true" className="size-4 text-fg-subtle group-hover:text-fg-muted" strokeWidth={1.75} />
      <span className="whitespace-nowrap max-sm:sr-only">My build</span>
      <span
        className={cn(
          'inline-flex h-6 min-w-6 items-center justify-center gap-1.5 rounded-md px-1.5 text-xs font-semibold tabular-nums transition-colors',
          empty ? 'bg-fg/7 text-fg-subtle' : 'bg-accent text-accent-fg',
          isLoading && 'opacity-0'
        )}
      >
        {itemCount}
        {!empty && totalText && (
          <span className="border-l border-accent-fg/25 pl-1.5 font-medium max-md:hidden lg:max-xl:hidden">{totalText}</span>
        )}
      </span>
    </NextLink>
  )
}
