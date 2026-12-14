import type { Metadata } from 'next'
import NextLink from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { GuidePager, RelatedParts } from '@/components/guides/guide-parts'
import { guideComponents } from '@/components/guides/mdx'
import { MobileToc, TableOfContents } from '@/components/guides/toc'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'
import { ALL_GUIDE_SLUGS, GUIDE_BODIES, GUIDE_TOPICS, getGuide, guideNeighbors } from '@/content/guides'

type Props = { params: Promise<{ slug: string }> }

export function generateStaticParams() {
  return ALL_GUIDE_SLUGS.map((slug) => ({ slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const guide = getGuide(slug)
  if (!guide) return { title: 'Guide not found', robots: { index: false } }
  return {
    title: guide.title,
    description: guide.description,
    alternates: { canonical: `/guides/${guide.slug}` },
    openGraph: {
      title: guide.title,
      description: guide.description,
      type: 'article',
      modifiedTime: guide.updated,
      section: GUIDE_TOPICS.find((t) => t.id === guide.topic)?.title,
    },
    twitter: { card: 'summary', title: guide.title, description: guide.description },
  }
}

const WRAP = 'mx-auto max-w-6xl px-4 pt-6 pb-20 sm:px-6 lg:px-8 lg:pt-8'
const GRID = 'lg:grid lg:grid-cols-[minmax(0,42rem)_13rem] lg:justify-between lg:gap-12'

const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

/**
 * /guides/[slug]. Every guide is prerendered from generateStaticParams; params are read inside
 * Suspense so an unknown slug streams the not-found page from the same static shell.
 */
export default function GuidePage({ params }: Props) {
  return (
    <Suspense fallback={<GuideSkeleton />}>
      <GuideView params={params} />
    </Suspense>
  )
}

async function GuideView({ params }: Props) {
  const { slug } = await params
  const guide = getGuide(slug)
  if (!guide) notFound()

  const { default: Body } = await GUIDE_BODIES[guide.slug]()
  const { prev, next } = guideNeighbors(guide.slug)
  const topic = GUIDE_TOPICS.find((t) => t.id === guide.topic)

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: guide.title,
    description: guide.description,
    dateModified: guide.updated,
    wordCount: guide.words,
    publisher: { '@type': 'Organization', name: 'HT Part Picker' },
  }

  return (
    <div className={WRAP}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <div className={GRID}>
        <article className="min-w-0">
          <nav aria-label="Breadcrumb" className="text-sm/5 text-fg-subtle">
            <NextLink href="/guides" className="rounded transition-colors hover:text-fg">
              Guides
            </NextLink>
            <span aria-hidden="true" className="px-1.5">
              /
            </span>
            <span className="text-fg-muted">{topic?.title}</span>
          </nav>
          <h1 className="mt-2 text-[28px]/9 font-semibold tracking-[-0.025em] text-balance text-fg sm:text-4xl/11">{guide.title}</h1>
          <p className="mt-3 text-base/7 text-pretty text-fg-muted sm:text-lg/8">{guide.description}</p>
          <p className="mt-4 flex flex-wrap items-center gap-x-2 text-[13px]/5 text-fg-subtle tabular-nums">
            <span>{guide.minutes} min read</span>
            <span aria-hidden="true">·</span>
            <span>
              Updated <time dateTime={guide.updated}>{dateFormat.format(new Date(guide.updated))}</time>
            </span>
          </p>

          <MobileToc sections={guide.sections} />

          <div className="mt-8 sm:mt-10">
            <Body components={guideComponents} />
          </div>

          <RelatedParts parts={guide.related} />
          <GuidePager prev={prev} next={next} />
        </article>

        <aside className="hidden lg:block">
          <div className="sticky top-24 pt-1">
            <TableOfContents sections={guide.sections} />
          </div>
        </aside>
      </div>
    </div>
  )
}

function GuideSkeleton() {
  return (
    <div className={WRAP} role="status" aria-busy="true">
      <span className="sr-only">Loading guide</span>
      <div className={GRID}>
        <div>
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mt-3.5 h-8 w-4/5 sm:h-10" />
          <SkeletonText lines={2} className="mt-4" />
          <Skeleton className="mt-4 h-3.5 w-40" />
          <Skeleton className="mt-10 h-40 w-full rounded-xl" />
          <SkeletonText lines={5} className="mt-10" />
          <SkeletonText lines={4} className="mt-6" />
        </div>
        <div className="hidden space-y-2.5 lg:block">
          <Skeleton className="h-3.5 w-24" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-3.5 w-full" />
          ))}
        </div>
      </div>
    </div>
  )
}
