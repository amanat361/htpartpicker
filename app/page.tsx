import { SITE_DESCRIPTION } from '@/lib/site'
import { pageMetadata } from '@/lib/seo'
import {
  ArrowRight,
  BookOpen,
  CircleCheck,
  Layers,
  Route,
  Ruler,
  Share2,
  Smartphone,
  Store,
  type LucideIcon,
} from 'lucide-react'
import NextLink from 'next/link'
import { Button } from '@/components/catalyst/button'
import { ExampleBuild, type ExampleRow } from '@/components/landing/example-build'
import { StaffPicks } from '@/components/landing/staff-picks'
import { CategoryIcon } from '@/components/shell/category-icon'
import { CATEGORIES, categoryHref } from '@/components/shell/nav'
import { fetchQuery } from 'convex/nextjs'
import { cacheLife, cacheTag } from 'next/cache'
import { api } from '@/convex/_generated/api'
import { lineCost } from '@/lib/build'
import type { Slot } from '@/lib/catalog/types'
import { getCategoryCounts } from './products/data'

/*
 * Landing page. The example build reads real catalog prices and photos; category counts come
 * from the catalog; staff picks come from published builds.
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
          slot: part.slot,
          label: part.label,
          slug: part.slug,
          name: product.name,
          image: product.imageUrl,
          qty: pair ? (part.qty === 2 ? 'Pair' : `${Math.ceil(part.qty / 2)} pairs`) : part.qty > 1 ? `${part.qty}` : null,
          cost: lineCost({ slot: part.slot, qty: part.qty, product }),
        },
      ]
    })
  } catch {
    return []
  }
}

/** Counts per category for the browse grid; an unreachable catalog just drops the counts. */
async function getCounts() {
  try {
    return await getCategoryCounts()
  } catch {
    return {}
  }
}

const PATHS: { title: string; href: string; icon: LucideIcon; body: string; cta: string }[] = [
  {
    title: 'Pick every part yourself',
    href: '/build',
    icon: Layers,
    body: 'Fill a slot at a time: display, receiver, speakers, subwoofer. Every pick is checked against the rest.',
    cta: 'Start a build',
  },
  {
    title: 'Get a complete build',
    href: '/guided',
    icon: Route,
    body: 'Set a budget and describe the room. Get a compatible build to tweak, with the reasons for each part.',
    cta: 'Open the guided builder',
  },
  {
    title: 'Plan the room first',
    href: '/planner',
    icon: Ruler,
    body: 'Enter the room and the seat. Get the screen size that fits and where each speaker goes.',
    cta: 'Open the room planner',
  },
]

const FEATURES: { title: string; icon: LucideIcon; body: string }[] = [
  { title: 'Compatibility checks.', icon: CircleCheck, body: 'Channels, power, impedance and screen size, checked as you pick.' },
  { title: 'Prices from several stores.', icon: Store, body: 'Every part lists its retailers, lowest price first.' },
  { title: 'Side by side.', icon: Layers, body: 'Compare up to four parts spec by spec before you commit.' },
  { title: 'Share and clone.', icon: Share2, body: 'Send a build with one link, or start from someone else’s.' },
  { title: 'Guides that get to the point.', icon: BookOpen, body: 'Layouts, power, placement and calibration in plain words.' },
  { title: 'Made for your phone too.', icon: Smartphone, body: 'Check your build in the store aisle, not just at your desk.' },
]

export const metadata = pageMetadata({ path: '/', title: 'Build your home theater like a PC', description: SITE_DESCRIPTION })

export default async function Home() {
  const [example, counts] = await Promise.all([getExampleBuild(), getCounts()])

  return (
    <>
      <Hero example={example} />

      {/* Browse */}
      <section aria-labelledby="browse-heading" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="max-w-2xl">
            <h2 id="browse-heading" className="text-3xl/9 font-semibold tracking-[-0.025em] text-fg sm:text-4xl/tight">
              Browse parts
            </h2>
            <p className="mt-3 text-base/7 text-fg-muted">Specs you can sort and filter, with prices from several retailers.</p>
          </div>
          <TextLink href="/compare">Compare parts</TextLink>
        </div>
        <ul className="mt-10 grid gap-px overflow-hidden rounded-2xl bg-border ring-1 ring-border sm:grid-cols-2 lg:grid-cols-3">
          {CATEGORIES.map((c) => {
            const count = counts[c.key]
            return (
              <li key={c.key} className="bg-panel">
                <NextLink
                  href={categoryHref(c.slug)}
                  className="group relative flex h-full items-center gap-4 px-4 py-3.5 transition-colors duration-150 outline-offset-[-2px] hover:bg-raised sm:items-start sm:p-6"
                >
                  <CategoryIcon
                    name={c.icon}
                    className="size-5 shrink-0 text-fg-subtle transition-colors duration-150 group-hover:text-accent-ink sm:mt-0.5"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="text-base/6 font-semibold text-fg">{c.plural}</span>
                      {count !== undefined && count > 0 && (
                        <span className="text-sm/6 text-fg-subtle tabular-nums">{count}</span>
                      )}
                    </span>
                    <span className="mt-1 hidden text-sm/6 text-fg-muted sm:block">{c.description}</span>
                  </span>
                </NextLink>
              </li>
            )
          })}
        </ul>
      </section>

      {/* Three ways in */}
      <section aria-labelledby="paths-heading" className="border-t border-border bg-panel">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="max-w-2xl">
            <h2 id="paths-heading" className="text-3xl/9 font-semibold tracking-[-0.025em] text-fg sm:text-4xl/tight">
              Start where you are
            </h2>
            <p className="mt-3 text-base/7 text-fg-muted">
              Know exactly what you want, or only know the room. Either way you end with the same build list.
            </p>
          </div>
          <dl className="mt-12 grid gap-x-8 gap-y-12 lg:grid-cols-3">
            {PATHS.map(({ title, href, icon: Icon, body, cta }) => (
              <div key={href} className="flex flex-col">
                <dt>
                  <Icon aria-hidden="true" strokeWidth={1.75} className="size-6 text-accent-ink" />
                  <span className="mt-4 block text-lg/7 font-semibold text-fg">{title}</span>
                </dt>
                <dd className="mt-2 flex flex-auto flex-col text-base/7 text-fg-muted">
                  <p className="flex-auto">{body}</p>
                  <p className="mt-5">
                    <TextLink href={href} strong>
                      {cta}
                    </TextLink>
                  </p>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* The navy band: the dark palette, scoped to this section */}
      <section data-theme="dark" aria-labelledby="features-heading" className="bg-bg text-fg">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="max-w-2xl">
            <h2 id="features-heading" className="text-3xl/9 font-semibold tracking-[-0.025em] text-fg sm:text-4xl/tight">
              Know it works before you buy it
            </h2>
            <p className="mt-3 text-base/7 text-fg-muted">
              A receiver short on channels, speakers it can&rsquo;t drive, a screen too small for the seat. The build list
              catches them before you check out.
            </p>
          </div>
          <dl className="mt-12 grid gap-x-8 gap-y-8 text-base/7 text-fg-muted sm:grid-cols-2 lg:grid-cols-3 lg:gap-y-10">
            {FEATURES.map(({ title, icon: Icon, body }) => (
              <div key={title} className="relative pl-9">
                <dt className="inline font-semibold text-fg">
                  <Icon aria-hidden="true" strokeWidth={1.75} className="absolute top-1 left-0 size-5 text-accent-ink" />
                  {title}
                </dt>{' '}
                <dd className="inline">{body}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <StaffPicks />

      {/* Closing call to action */}
      <section aria-labelledby="cta-heading" className="relative isolate overflow-hidden border-t border-border">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 mx-auto h-full max-w-4xl bg-[radial-gradient(closest-side,var(--glow),transparent)]"
        />
        <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6 sm:py-28">
          <h2 id="cta-heading" className="text-3xl/9 font-semibold tracking-[-0.025em] text-fg sm:text-4xl/tight">
            Make the room you keep picturing
          </h2>
          <p className="mx-auto mt-4 max-w-md text-base/7 text-fg-muted">
            Free, and no account needed to start. Sign up later to keep your builds on every device.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button href="/build">
              Start a build
              <ArrowRight data-slot="icon" />
            </Button>
            <Button href="/guides/start-here" outline>
              Read the start here guide
            </Button>
          </div>
        </div>
      </section>
    </>
  )
}

function Hero({ example }: { example: ExampleRow[] }) {
  return (
    <section className="relative isolate overflow-hidden border-b border-border">
      {/* Grid lines fading out from the top right, and the screen's glow behind the figure */}
      <svg
        aria-hidden="true"
        className="absolute inset-0 -z-10 size-full stroke-border [mask-image:radial-gradient(100%_100%_at_top_right,white,transparent)]"
      >
        <defs>
          <pattern id="hero-grid" width={160} height={160} x="50%" y={-1} patternUnits="userSpaceOnUse">
            <path d="M.5 160V.5H160" fill="none" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" strokeWidth={0} fill="url(#hero-grid)" />
      </svg>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-0 -z-10 h-[40rem] w-[56rem] translate-x-1/4 -translate-y-1/4 bg-[radial-gradient(closest-side,var(--glow),transparent)]"
      />

      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pt-12 pb-16 sm:px-6 sm:pt-20 sm:pb-24 lg:grid-cols-[1fr_1.05fr] lg:gap-16 lg:px-8 lg:pt-24 lg:pb-28">
        <div className="max-w-xl">
          <h1 className="text-[2.5rem]/[1.05] font-semibold tracking-[-0.035em] text-fg sm:text-6xl/[1.03] xl:text-[4rem]/[1.02]">
            Build your home theater like you&rsquo;d build a PC
          </h1>
          <p className="mt-6 max-w-lg text-lg/8 text-pretty text-fg-muted">
            Pick a part for every slot, check that it all works together and find the best price before you buy.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Button href="/build" className="max-sm:flex-1">
              Start a build
              <ArrowRight data-slot="icon" />
            </Button>
            <Button href="/products" outline className="max-sm:flex-1">
              Browse parts
            </Button>
          </div>
          <p className="mt-6 text-sm/6 text-fg-muted">
            Not sure what you need?{' '}
            <NextLink
              href="/guided"
              className="rounded-sm font-semibold text-accent-ink underline-offset-4 transition-colors hover:underline"
            >
              Answer a few questions instead
            </NextLink>
          </p>
        </div>

        {example.length > 0 && <ExampleBuild rows={example} />}
      </div>
    </section>
  )
}

function TextLink({ href, children, strong = false }: { href: string; children: React.ReactNode; strong?: boolean }) {
  return (
    <NextLink
      href={href}
      className={
        strong
          ? 'group inline-flex items-center gap-1.5 rounded-md text-sm/6 font-semibold text-accent-ink'
          : 'group inline-flex shrink-0 items-center gap-1.5 rounded-md text-sm/6 font-semibold text-fg-muted transition-colors hover:text-fg'
      }
    >
      {children}
      <ArrowRight aria-hidden="true" className="size-4 transition-transform duration-150 ease-out group-hover:translate-x-0.5" />
    </NextLink>
  )
}
