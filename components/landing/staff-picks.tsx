'use client'

/**
 * Landing page strip: the top-voted published builds by the "HT Part Picker" staff account.
 * Reads the community gallery's first page (top sort) and keeps the staff builds. Skeleton
 * cards hold the space while it loads; the strip disappears if there are none or the read fails.
 */
import { useQuery } from 'convex/react'
import { ArrowRight } from 'lucide-react'
import NextLink from 'next/link'
import { BuildCard, BuildCardSkeleton } from '@/components/community'
import { api } from '@/convex/_generated/api'

const SHOWN = 3

export function StaffPicks() {
  const result = useQuery(api.community.listPublic, { paginationOpts: { numItems: 30, cursor: null }, sort: 'top' })
  const picks = result?.page.filter((b) => b.author.isStaff).slice(0, SHOWN)
  if (picks !== undefined && picks.length === 0) return null

  return (
    <section aria-labelledby="staff-picks-heading" className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
      <div className="flex items-end justify-between gap-4">
        <h2 id="staff-picks-heading" className="text-2xl/8 font-semibold tracking-tight text-fg">
          Staff picks
        </h2>
        <NextLink
          href="/builds"
          className="inline-flex shrink-0 items-center gap-1 rounded-md text-sm font-medium text-fg-muted transition-colors hover:text-fg"
        >
          All community builds
          <ArrowRight aria-hidden="true" className="size-4" />
        </NextLink>
      </div>
      <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
        {picks === undefined
          ? Array.from({ length: SHOWN }, (_, i) => (
              <li key={i} className={i === 2 ? 'sm:max-lg:hidden' : undefined}>
                <BuildCardSkeleton />
              </li>
            ))
          : picks.map((build, i) => (
              <li key={build.shareId} className={i === 2 ? 'sm:max-lg:hidden' : undefined}>
                <BuildCard build={build} />
              </li>
            ))}
      </ul>
    </section>
  )
}
