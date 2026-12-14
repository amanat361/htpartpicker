import { ArrowRight, CircleCheck, Route, Ruler, TriangleAlert, Users } from 'lucide-react'
import NextLink from 'next/link'
import { Button } from '@/components/catalyst/button'
import { CategoryIcon } from '@/components/shell/category-icon'
import { CATEGORIES, categoryHref } from '@/components/shell/nav'
import { Price } from '@/components/ui/price'
import { cn } from '@/lib/ui/cn'

/*
 * Temporary landing page for the rebuild. Phase 4 adds featured community builds.
 */

const EXAMPLE_BUILD: { slot: string; name: string; qty?: string; price: number }[] = [
  { slot: 'Display', name: 'LG C5 OLED 65"', price: 1797 },
  { slot: 'Receiver', name: 'Denon AVR-X3800H', price: 1699 },
  { slot: 'Front L/R', name: 'Klipsch RP-600M II', qty: 'Pair', price: 649 },
  { slot: 'Center', name: 'Klipsch RP-504C II', price: 499 },
  { slot: 'Subwoofer', name: 'SVS SB-1000 Pro', price: 699 },
]

const TOOLS = [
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
]

export default function Home() {
  const exampleTotal = EXAMPLE_BUILD.reduce((sum, row) => sum + row.price, 0)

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

          <ExampleBuild total={exampleTotal} />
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

      {/* Tools */}
      <section aria-labelledby="tools-heading" className="border-t border-border">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <h2 id="tools-heading" className="text-2xl/8 font-semibold tracking-tight text-fg">
            Not sure where to start?
          </h2>
          <div className="mt-8 grid gap-10 md:grid-cols-3 md:gap-8">
            {TOOLS.map(({ title, href, icon: Icon, body }) => (
              <div key={href}>
                <Icon aria-hidden="true" strokeWidth={1.75} className="size-5 text-accent-ink" />
                <h3 className="mt-3 text-base/6 font-semibold text-fg">{title}</h3>
                <p className="mt-1 max-w-sm text-sm/6 text-fg-muted">{body}</p>
                <NextLink
                  href={href}
                  className="mt-3 inline-flex items-center gap-1 rounded-md text-sm font-medium text-fg transition-colors hover:text-accent-ink"
                >
                  Open {title.toLowerCase()}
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
function ExampleBuild({ total }: { total: number }) {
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
          <Price value={total} style="whole" className="text-lg font-semibold tracking-tight text-fg" />
          <p className="text-xs text-fg-subtle">7 parts</p>
        </div>
      </div>

      <dl className="px-2 py-1.5">
        {EXAMPLE_BUILD.map((row) => (
          <div
            key={row.slot}
            className="grid grid-cols-[5.5rem_1fr_auto] items-baseline gap-3 rounded-lg px-3 py-2 sm:grid-cols-[6.5rem_1fr_auto]"
          >
            <dt className="text-xs/5 text-fg-subtle">{row.slot}</dt>
            <dd className="min-w-0 truncate text-sm/5 text-fg">
              {row.name}
              {row.qty && <span className="ml-1.5 text-xs text-fg-subtle">{row.qty}</span>}
            </dd>
            <dd className="text-sm/5 text-fg-muted">
              <Price value={row.price} style="whole" />
            </dd>
          </div>
        ))}
        <div className="px-3 pt-1 pb-1.5 text-xs text-fg-subtle">Surrounds and a streamer not shown</div>
      </dl>

      <div className="space-y-1.5 border-t border-border px-5 py-3.5">
        <CompatLine tone="ok" text="Receiver powers all 7 speakers" />
        <CompatLine tone="warn" text="Pick height speakers to finish the 5.1.2 layout" />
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
