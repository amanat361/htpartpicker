import { ArrowRight, CircleX, Info, TriangleAlert } from 'lucide-react'
import type { Metadata } from 'next'
import NextLink from 'next/link'
import { BuildCard } from '@/components/community/build-card'
import { catches, getBuildsToCopy, getStarters, tiles } from '@/components/landing/data'
import { PartSearch } from '@/components/landing/part-search'
import { StarterHero } from '@/components/landing/starter-hero'
import { CATEGORIES, categoryHref } from '@/components/shell/nav'
import { pageMetadata } from '@/lib/seo'
import { SITE_DESCRIPTION, SITE_NAME } from '@/lib/site'
import { cn } from '@/lib/ui/cn'
import { getCategoryCounts } from './products/data'

/*
 * Homepage: a working starter build first, then the catalog, what the checker catches, and builds
 * to copy. Everything shown is real: catalog prices, engine findings, published builds.
 */

export const metadata: Metadata = {
  ...pageMetadata({ path: '/', title: 'Build your home theater like a PC', description: SITE_DESCRIPTION }),
  // The root template doesn't apply to the page beside it, so the brand goes in by hand.
  title: { absolute: `${SITE_NAME}: build your home theater like a PC` },
}

const h2 = 'text-3xl/9 font-semibold tracking-[-0.035em] text-balance text-fg sm:text-5xl/[1.05]'

/** What people shop for first leads the grid. */
const TILE_ORDER = ['tv', 'speaker', 'receiver', 'subwoofer', 'soundbar', 'projector', 'screen', 'amplifier', 'source']
const TILES = TILE_ORDER.flatMap((key) => CATEGORIES.filter((c) => c.key === key))

const SEVERITY = {
  error: { icon: CircleX, tone: 'text-err' },
  warning: { icon: TriangleAlert, tone: 'text-warn' },
  note: { icon: Info, tone: 'text-info' },
} as const

export default async function Home() {
  const [starters, counts, builds] = await Promise.all([getStarters(), getCategoryCounts().catch(() => ({}) as Record<string, number>), getBuildsToCopy()])
  const total = Object.values(counts).reduce((a: number, b) => a + (b ?? 0), 0)

  return (
    <>
      <StarterHero starters={starters} />

      <section aria-labelledby="parts" className="mx-auto max-w-7xl px-4 pt-24 sm:px-6 sm:pt-32 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
          <div className="max-w-xl">
            <h2 id="parts" className={h2}>
              Old gear counts too
            </h2>
            <p className="mt-4 text-lg/7 text-pretty text-fg-muted">
              {total > 0 ? `${total.toLocaleString('en-US')} parts` : 'Parts'} with full specs, including models no longer sold. Add what you own and
              build around it.
            </p>
          </div>
          <PartSearch />
        </div>
        <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-6">
          {TILES.map((c, i) => {
            const tile = tiles[c.key]
            const count = (counts as Record<string, number | undefined>)[c.key]
            return (
              <li key={c.key} className={cn(i < 3 ? 'lg:col-span-2' : 'lg:col-span-1', i === 0 && 'max-lg:col-span-2')}>
                <NextLink
                  href={categoryHref(c.slug)}
                  className="group flex h-full flex-col rounded-2xl bg-[oklch(0.955_0.014_280)] p-4 transition-colors duration-150 hover:bg-[oklch(0.925_0.03_280)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:p-5"
                  data-theme="light"
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-[15px]/5 font-semibold text-fg sm:text-base/6">{c.key === 'amplifier' ? 'Amplifiers' : c.key === 'screen' ? 'Screens' : c.plural}</span>
                    {!!count && <span className="text-sm/5 text-fg-muted tabular-nums">{count}</span>}
                  </span>
                  <span className={cn('mt-4 flex items-center justify-center', i < 3 ? 'h-36 sm:h-44' : 'h-24 sm:h-28')}>
                    {tile && (
                      // eslint-disable-next-line @next/next/no-img-element -- local, already sized
                      <img
                        src={`/landing/tile-${c.key}.webp`}
                        alt=""
                        width={tile.w}
                        height={tile.h}
                        loading="lazy"
                        className="max-h-full w-auto max-w-full object-contain mix-blend-multiply"
                      />
                    )}
                  </span>
                </NextLink>
              </li>
            )
          })}
        </ul>
      </section>

      <section aria-labelledby="checks" className="mx-auto max-w-7xl px-4 pt-24 sm:px-6 sm:pt-32 lg:px-8">
        <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.35fr]">
          <div>
            <h2 id="checks" className={h2}>
              Find the mistake before you pay for it
            </h2>
            <p className="mt-4 max-w-md text-lg/7 text-pretty text-fg-muted">
              We check every part you add against the rest of the build and your room.
            </p>
          </div>
          <ul className="divide-y divide-border border-y border-border">
            {catches.map((c) => {
              const { icon: Icon, tone } = SEVERITY[c.severity]
              return (
                <li key={c.id} className="flex gap-4 py-6">
                  <Icon aria-hidden="true" className={cn('mt-0.5 size-5 shrink-0', tone)} strokeWidth={2} />
                  <div>
                    <p className="text-lg/6 font-semibold tracking-[-0.01em] text-fg">{c.title}</p>
                    <p className="mt-1.5 text-[15px]/6 text-pretty text-fg-muted">{c.detail}</p>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      {builds.length > 0 && (
        <section aria-labelledby="copy" className="mx-auto max-w-7xl px-4 pt-24 sm:px-6 sm:pt-32 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <h2 id="copy" className={h2}>
              Start from a finished build
            </h2>
            <NextLink href="/builds" className="group inline-flex items-center gap-1 rounded-sm text-base/6 font-semibold text-accent-ink">
              All builds
              <ArrowRight aria-hidden="true" className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" />
            </NextLink>
          </div>
          <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {builds.map((b, i) => (
              <li key={b.shareId} className={i === 2 ? 'sm:max-lg:hidden' : undefined}>
                <BuildCard build={b} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="h-24 sm:h-32" />
    </>
  )
}
