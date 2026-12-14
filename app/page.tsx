import { ArrowRight, BookOpen, CircleCheck, Route, Ruler, TriangleAlert, Users } from 'lucide-react'
import NextLink from 'next/link'
import { Button } from '@/components/catalyst/button'
import { CategoryIcon } from '@/components/shell/category-icon'
import { CATEGORIES, categoryHref } from '@/components/shell/nav'
import { StaffPicks } from '@/components/landing/staff-picks'
import { Price } from '@/components/ui/price'
import { fetchQuery } from 'convex/nextjs'
import { cacheLife, cacheTag } from 'next/cache'
import { api } from '@/convex/_generated/api'
import { lineCost } from '@/lib/build'
import type { Slot } from '@/lib/catalog/types'
import { cn } from '@/lib/ui/cn'

/*
 * Landing page. The example build reads real catalog prices; staff picks come from published builds.
 */

/** A real 5.1.2 build from the catalog, minus the surrounds (the compat line asks for them). */
const EXAMPLE_PARTS: { slot: Slot; label: string; slug: string; qty: number }[] = [
  { slot: 'display', label: 'Display', slug: 'lg-c5-oled-65', qty: 1 },
  { slot: 'receiver', label: 'Receiver', slug: 'denon-avr-x3800h', qty: 1 },
  { slot: 'front', label: 'Front L/R', slug: 'klipsch-reference-premiere-rp-600m-ii', qty: 2 },
  { slot: 'center', label: 'Center', slug: 'klipsch-rp-5203c', qty: 1 },
  { slot: 'height', label: 'Heights', slug: 'klipsch-rp-500sa-ii', qty: 2 },
  { slot: 'subwoofer', label: 'Subwoofer', slug: 'svs-sb-1000-pro', qty: 1 },
]

type ExampleRow = { label: string; slug: string; name: string; qty: string | null; cost: number | null }

/**
 * The example build's rows with today's catalog prices. Cached like the product pages; a part that
 * is missing from the catalog drops out, and an unreachable catalog leaves the figure without rows.
 */
async function getExampleBuild(): Promise<ExampleRow[]> {
  'use cache'
  cacheLife('hours')
  cacheTag('products')
  try {
    const products = await Promise.all(EXAMPLE_PARTS.map((p) => fetchQuery(api.products.getBySlug, { slug: p.slug })))
    return EXAMPLE_PARTS.flatMap((part, i) => {
      const product = products[i]
      if (!product) return []
      const pair = product.category === 'speaker' && product.specs.soldAs === 'pair'
      return [
        {
          label: part.label,
          slug: part.slug,
          name: product.name,
          qty: pair ? (part.qty === 2 ? 'Pair' : `${Math.ceil(part.qty / 2)} pairs`) : part.qty > 1 ? `${part.qty}` : null,
          cost: lineCost({ slot: part.slot, qty: part.qty, product }),
        },
      ]
    })
  } catch {
    return []
  }
}

const TOOLS: { title: string; href: string; icon: typeof Ruler; body: string; cta?: string }[] = [
  {
    title: 'Room planner',
    href: '/planner',
    icon: Ruler,
    body: 'Enter your room. Get the screen size for your seat and where every speaker goes.',
  },
  {
    title: 'Guided builder',
    href: '/guided',
    icon: Route,
    body: 'Set a budget and a room. Get a complete, compatible build to tweak.',
  },
  {
    title: 'Community builds',
    href: '/builds',
    icon: Users,
    body: 'See what people actually built, upvote the good ones and clone a starting point.',
  },
  {
    title: 'Start here guide',
    href: '/guides/start-here',
    icon: BookOpen,
    body: 'What to buy first, how the room shapes it and where the money matters.',
    cta: 'Read the guide',
  },
]

export default async function Home() {
  const example = await getExampleBuild()

  return (
    <>
      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-40 -z-10 mx-auto h-[36rem] max-w-5xl bg-[radial-gradient(closest-side,var(--glow),transparent)] opacity-90"
        />
        <div className="mx-auto grid max-w-7xl gap-12 px-4 pt-14 pb-16 sm:px-6 sm:pt-20 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-16 lg:px-8 lg:pt-24 lg:pb-24">
          <div className="max-w-xl">
            <h1 className="text-[2.5rem]/[1.05] font-semibold tracking-[-0.035em] text-fg sm:text-6xl/[1.02]">
              Build your home theater like you&rsquo;d build a PC
            </h1>
            <p className="mt-5 max-w-md text-lg/7 text-pretty text-fg-muted">
              Pick a part for every slot, see what works together and find the best price before you buy.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button href="/build">
                Start a build
                <ArrowRight data-slot="icon" />
              </Button>
              <Button href="/guided" outline>
                Use the guided builder
              </Button>
            </div>
          </div>

          {example.length > 0 && <ExampleBuild rows={example} />}
        </div>
      </section>

      {/* Categories */}
      <section aria-labelledby="browse-heading" className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <h2 id="browse-heading" className="text-2xl/8 font-semibold tracking-tight text-fg">
            Browse parts
          </h2>
          <NextLink
            href="/compare"
            className="inline-flex shrink-0 items-center gap-1 rounded-md text-sm font-medium text-fg-muted transition-colors hover:text-fg"
          >
            Compare parts
            <ArrowRight aria-hidden="true" className="size-4" />
          </NextLink>
        </div>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CATEGORIES.map((c) => (
            <li key={c.key}>
              <NextLink
                href={categoryHref(c.slug)}
                className="group flex h-full items-start gap-4 rounded-xl border border-border bg-panel p-4 shadow-card transition-colors duration-150 hover:border-border-strong hover:bg-raised"
              >
                <CategoryIcon
                  name={c.icon}
                  className="mt-0.5 size-5 shrink-0 text-fg-subtle transition-colors duration-150 group-hover:text-accent-ink"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px]/6 font-medium text-fg">{c.plural}</span>
                  <span className="mt-0.5 block text-sm/5 text-fg-muted">{c.description}</span>
                </span>
                <ArrowRight
                  aria-hidden="true"
                  className="mt-1 size-4 shrink-0 text-fg-subtle opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                />
              </NextLink>
            </li>
          ))}
        </ul>
      </section>

      <StaffPicks />

      {/* Tools */}
      <section aria-labelledby="tools-heading" className="border-t border-border">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <h2 id="tools-heading" className="text-2xl/8 font-semibold tracking-tight text-fg">
            Not sure where to start?
          </h2>
          <div className="mt-8 grid gap-10 sm:grid-cols-2 sm:gap-8 lg:grid-cols-4">
            {TOOLS.map(({ title, href, icon: Icon, body, cta }) => (
              <div key={href}>
                <Icon aria-hidden="true" strokeWidth={1.75} className="size-5 text-accent-ink" />
                <h3 className="mt-3 text-base/6 font-semibold text-fg">{title}</h3>
                <p className="mt-1 max-w-sm text-sm/6 text-fg-muted">{body}</p>
                <NextLink
                  href={href}
                  className="mt-3 inline-flex items-center gap-1 rounded-md text-sm font-medium text-fg transition-colors hover:text-accent-ink"
                >
                  {cta ?? `Open ${title.toLowerCase()}`}
                  <ArrowRight aria-hidden="true" className="size-4" />
                </NextLink>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}

/** A miniature of the build list, so the pitch shows the product instead of describing it. */
function ExampleBuild({ rows }: { rows: ExampleRow[] }) {
  const priced = rows.filter((r) => r.cost !== null)
  const total = priced.reduce((sum, r) => sum + (r.cost ?? 0), 0)
  return (
    <figure
      aria-label="Example build"
      className="relative mx-auto w-full max-w-lg rounded-2xl border border-border-strong bg-panel shadow-pop lg:mx-0 lg:justify-self-end"
    >
      <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-3.5">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-fg">Living room 5.1.2</p>
          <p className="text-xs text-fg-subtle">Example build</p>
        </div>
        <div className="text-right">
          {priced.length > 0 && (
            <Price value={total} style="whole" className="text-lg font-semibold tracking-tight text-fg" />
          )}
          <p className="text-xs text-fg-subtle tabular-nums">
            {rows.length} {rows.length === 1 ? 'part' : 'parts'}
          </p>
        </div>
      </div>

      <dl className="px-2 py-1.5">
        {rows.map((row) => (
          <div
            key={row.slug}
            className="grid grid-cols-[5.5rem_1fr_auto] items-baseline gap-3 rounded-lg px-3 py-2 sm:grid-cols-[6.5rem_1fr_auto]"
          >
            <dt className="text-xs/5 text-fg-subtle">{row.label}</dt>
            <dd className="min-w-0 truncate text-sm/5 text-fg">
              <NextLink href={`/product/${row.slug}`} className="rounded-sm transition-colors hover:text-accent-ink">
                {row.name}
              </NextLink>
              {row.qty && <span className="ml-1.5 text-xs text-fg-subtle">{row.qty}</span>}
            </dd>
            <dd className="text-sm/5 text-fg-muted">
              <Price value={row.cost} style="whole" />
            </dd>
          </div>
        ))}
      </dl>

      <div className="space-y-1.5 border-t border-border px-5 py-3.5">
        <CompatLine tone="ok" text="Receiver powers all 7 channels of 5.1.2" />
        <CompatLine tone="warn" text="Pick surround speakers to finish the 5.1.2 layout" />
      </div>
    </figure>
  )
}

function CompatLine({ tone, text }: { tone: 'ok' | 'warn'; text: string }) {
  const Icon = tone === 'ok' ? CircleCheck : TriangleAlert
  return (
    <p className="flex items-center gap-2 text-sm/5 text-fg-muted">
      <Icon aria-hidden="true" strokeWidth={1.75} className={cn('size-4 shrink-0', tone === 'ok' ? 'text-ok' : 'text-warn')} />
      <span className="min-w-0">{text}</span>
    </p>
  )
}
