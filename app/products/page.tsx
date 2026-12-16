import { pageMetadata } from '@/lib/seo'
import { ArrowRight, ChevronRight } from 'lucide-react'
import type { Metadata } from 'next'
import NextLink from 'next/link'
import { CategoryIcon } from '@/components/shell/category-icon'
import { CATEGORIES, categoryHref } from '@/components/shell/nav'
import { formatNumber } from '@/lib/ui/format'
import { getCategoryCounts } from './data'

export const metadata: Metadata = pageMetadata({
  path: '/products',
  title: 'Browse parts',
  description: 'Displays, receivers, speakers, subwoofers and sources with full specs and the best price we found.',
})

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
  const total = Object.values(counts).reduce<number>((a, b) => a + (b ?? 0), 0)
  return (
    <div className="mx-auto max-w-7xl px-4 pt-12 pb-24 sm:px-6 lg:px-8 lg:pt-16">
      <div className="max-w-2xl">
        <h1 className="text-4xl/[1.1] font-semibold tracking-[-0.03em] text-balance text-fg sm:text-5xl/[1.05]">Browse parts</h1>
        <p className="mt-4 text-lg/8 text-pretty text-fg-muted">
          {total > 0 ? `${formatNumber(total, 0)} parts with full specs and real store prices. ` : 'Full specs and real store prices. '}
          Filter by what matters, compare side by side, add to your build.
        </p>
      </div>

      <div className="mt-14 space-y-14">
        {GROUPS.map((g) => (
          <section key={g.title} aria-labelledby={`group-${g.title}`}>
            <h2 id={`group-${g.title}`} className="text-base/7 font-semibold text-fg">
              {g.title}
            </h2>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {g.keys.map((key) => {
                const c = CATEGORIES.find((x) => x.key === key)
                if (!c) return null
                const n = counts[c.key]
                return (
                  <li key={c.key}>
                    <NextLink
                      href={categoryHref(c.slug)}
                      className="group relative flex h-full items-start gap-4 rounded-xl bg-panel p-5 shadow-card ring-1 ring-border transition-[box-shadow,background-color] duration-150 ease-out hover:ring-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-ink">
                        <CategoryIcon name={c.icon} className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="text-base/6 font-semibold text-fg">{c.plural}</span>
                          {n !== undefined && (
                            <span className="shrink-0 text-sm/6 text-fg-subtle tabular-nums">{formatNumber(n, 0)}</span>
                          )}
                        </span>
                        <span className="mt-1 block text-sm/6 text-pretty text-fg-muted">{c.description}</span>
                      </span>
                      <ChevronRight
                        aria-hidden="true"
                        className="mt-0.5 size-5 shrink-0 text-fg-subtle transition-[color,translate] duration-150 ease-out group-hover:translate-x-0.5 group-hover:text-accent-ink"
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

      {/* Navy alternate: the one place to say older, unpriced models are here too. */}
      <section
        data-theme="dark"
        aria-labelledby="older-gear"
        className="mt-20 overflow-hidden rounded-2xl bg-bg px-6 py-10 text-fg ring-1 ring-border sm:px-10 sm:py-12"
      >
        <div className="lg:flex lg:items-end lg:justify-between lg:gap-12">
          <div className="max-w-xl">
            <h2 id="older-gear" className="text-2xl/8 font-semibold tracking-[-0.02em] text-fg sm:text-3xl/9">
              Already own some gear?
            </h2>
            <p className="mt-3 text-base/7 text-pretty text-fg-muted">
              Older and discontinued models stay in the catalog without a store price. Add yours to a build and
              check what works with it.
            </p>
          </div>
          <ul className="mt-8 grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-3 lg:mt-0 lg:shrink-0">
            {['receiver', 'tv', 'speaker', 'subwoofer', 'projector', 'amplifier'].map((key) => {
              const c = CATEGORIES.find((x) => x.key === key)
              if (!c) return null
              return (
                <li key={key}>
                  <NextLink
                    href={`${categoryHref(c.slug)}?avail=unpriced`}
                    className="group flex min-h-11 items-center gap-1.5 rounded-md text-sm/6 font-medium text-fg-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    Older {c.plural.replace(/^AV /, '').replace(/^([A-Z])(?=[a-z])/, (m) => m.toLowerCase())}
                    <ArrowRight
                      aria-hidden="true"
                      className="size-4 text-fg-subtle transition-[color,translate] duration-150 group-hover:translate-x-0.5 group-hover:text-accent-ink"
                      strokeWidth={1.75}
                    />
                  </NextLink>
                </li>
              )
            })}
          </ul>
        </div>
      </section>
    </div>
  )
}
