import { ChevronRight } from 'lucide-react'
import type { Metadata } from 'next'
import NextLink from 'next/link'
import { CategoryIcon } from '@/components/shell/category-icon'
import { CATEGORIES, categoryHref } from '@/components/shell/nav'
import { formatNumber } from '@/lib/ui/format'
import { getCategoryCounts } from './data'

export const metadata: Metadata = {
  title: 'Browse parts',
  description: 'Displays, receivers, speakers, subwoofers and sources with full specs and the best price we found.',
}

/** Grouped the way a theater comes together: picture, then the electronics, then the sound. */
const GROUPS: { title: string; keys: string[] }[] = [
  { title: 'Picture', keys: ['tv', 'projector', 'screen'] },
  { title: 'Electronics', keys: ['receiver', 'amplifier', 'source'] },
  { title: 'Sound', keys: ['speaker', 'subwoofer', 'soundbar'] },
]

export default async function ProductsIndex() {
  // Cached for hours, so the counts are part of the static page. A failed read drops the counts,
  // never the page.
  const counts = await getCategoryCounts().catch(() => ({}) as Awaited<ReturnType<typeof getCategoryCounts>>)
  return (
    <div className="mx-auto max-w-7xl px-4 pt-10 pb-20 sm:px-6 lg:px-8 lg:pt-14">
      <h1 className="text-3xl/9 font-semibold tracking-[-0.025em] text-fg sm:text-4xl/10">Browse parts</h1>
      <p className="mt-2 max-w-xl text-base/7 text-pretty text-fg-muted">
        Filter by the specs that matter, compare side by side and add parts to your build.
      </p>

      <div className="mt-10 grid gap-x-10 gap-y-10 md:grid-cols-3">
        {GROUPS.map((g) => (
          <section key={g.title} aria-labelledby={`group-${g.title}`}>
            <h2 id={`group-${g.title}`} className="border-b border-border pb-2 text-sm/6 font-medium text-fg-subtle">
              {g.title}
            </h2>
            <ul className="divide-y divide-border">
              {g.keys.map((key) => {
                const c = CATEGORIES.find((x) => x.key === key)
                if (!c) return null
                return (
                  <li key={c.key}>
                    <NextLink
                      href={categoryHref(c.slug)}
                      className="group -mx-3 flex items-start gap-3.5 rounded-lg px-3 py-4 transition-colors duration-150 hover:bg-raised focus-visible:bg-raised"
                    >
                      <CategoryIcon
                        name={c.icon}
                        className="mt-0.5 size-5 shrink-0 text-fg-subtle transition-colors group-hover:text-accent-ink"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="text-[15px]/6 font-medium text-fg">{c.plural}</span>
                          {counts[c.key] !== undefined && (
                            <span className="shrink-0 text-xs/5 text-fg-subtle tabular-nums">
                              {formatNumber(counts[c.key], 0)} {counts[c.key] === 1 ? 'product' : 'products'}
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block text-sm/5 text-pretty text-fg-muted">{c.description}</span>
                      </span>
                      <ChevronRight
                        aria-hidden="true"
                        className="mt-1 size-4 shrink-0 text-fg-subtle transition-colors group-hover:text-fg-muted"
                        strokeWidth={1.75}
                      />
                    </NextLink>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
