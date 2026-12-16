import { pageMetadata } from '@/lib/seo'
import { ChevronRight } from 'lucide-react'
import type { Metadata } from 'next'
import NextLink from 'next/link'
import { getGuide, guidesByTopic } from '@/content/guides'

export const metadata: Metadata = pageMetadata({
  path: '/guides',
  title: 'Guides',
  description:
    'Practical home theater guides: speaker layouts and placement, receiver channels, impedance, screen size, projector throw, HDMI 2.1 and eARC.',
})

/** Grouped the way questions come up: planning first, then sound, picture and wiring. */
export default function GuidesIndex() {
  const groups = guidesByTopic()
  const start = getGuide('start-here')

  return (
    <div className="mx-auto max-w-7xl px-4 pt-10 pb-20 sm:px-6 lg:px-8 lg:pt-14">
      <h1 className="text-3xl/9 font-semibold tracking-[-0.025em] text-fg sm:text-4xl/10">Guides</h1>
      <p className="mt-2 max-w-xl text-base/7 text-pretty text-fg-muted">
        The rules of thumb behind every compatibility check, with the numbers to plan your room.
      </p>

      {start && (
        <NextLink
          href={`/guides/${start.slug}`}
          className="group mt-8 flex items-center gap-4 rounded-xl border border-border bg-panel px-5 py-4 shadow-card transition-colors duration-150 hover:border-border-strong hover:bg-raised sm:px-6 sm:py-5"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-base/7 font-semibold text-fg sm:text-lg/7">{start.title}</span>
            <span className="mt-0.5 block text-sm/6 text-pretty text-fg-muted">{start.description}</span>
          </span>
          <span className="hidden shrink-0 text-[13px]/5 text-fg-subtle tabular-nums sm:block">{start.minutes} min</span>
          <ChevronRight
            aria-hidden="true"
            className="size-4 shrink-0 text-fg-subtle transition-colors group-hover:text-fg-muted"
            strokeWidth={1.75}
          />
        </NextLink>
      )}

      <div className="mt-12 grid gap-x-12 gap-y-12 md:grid-cols-2">
        {groups.map(({ topic, guides }) => {
          const rows = guides.filter((g) => g.slug !== 'start-here')
          if (rows.length === 0) return null
          return (
            <section key={topic.id} aria-labelledby={`topic-${topic.id}`}>
              <h2 id={`topic-${topic.id}`} className="border-b border-border pb-2 text-sm/6 font-medium text-fg-subtle">
                {topic.title}
              </h2>
              <ul className="divide-y divide-border">
                {rows.map((g) => (
                  <li key={g.slug}>
                    <NextLink
                      href={`/guides/${g.slug}`}
                      className="group -mx-3 flex items-start gap-4 rounded-lg px-3 py-4 transition-colors duration-150 hover:bg-raised focus-visible:bg-raised"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px]/6 font-medium text-fg">{g.title}</span>
                        <span className="mt-0.5 block text-sm/5 text-pretty text-fg-muted">{g.description}</span>
                      </span>
                      <span className="mt-0.5 shrink-0 text-[13px]/5 whitespace-nowrap text-fg-subtle tabular-nums">
                        {g.minutes} min
                      </span>
                    </NextLink>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}
