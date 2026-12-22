import { breadcrumbJsonLd, JsonLd, pageMetadata } from '@/lib/seo'
import { ChevronRight } from 'lucide-react'
import type { Metadata } from 'next'
import NextLink from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { preload } from 'react-dom'
import { CategoryBrowser, CategoryBrowserSkeleton, CategoryBrowserStatic } from '@/components/browse/category-browser'
import { Skeleton } from '@/components/ui/skeleton'
import { CATEGORIES, categoryBySlug, type Category } from '@/lib/catalog'
import { catalogUrl } from '@/lib/catalog/url'
import { getFirstRows } from '../data'

/** What people type into a search engine, for the title and snippet. The page heading stays short. */
const SEARCH: Record<Category, { title: string; description: string }> = {
  tv: {
    title: 'Compare TVs by size, panel and price',
    description: 'OLED, Mini-LED and LED TVs side by side: size, refresh rate, HDMI 2.1 ports, HDR formats and price. Check that one fits your home theater build.',
  },
  projector: {
    title: 'Compare home theater projectors by throw, lumens and price',
    description: 'Long-throw, short-throw and ultra short throw projectors side by side: brightness, throw ratio, resolution, light source and price.',
  },
  screen: {
    title: 'Compare projector screens by size, gain and price',
    description: 'Fixed, motorized and ALR projector screens side by side: size, gain, material and price. Match one to your projector and room.',
  },
  receiver: {
    title: 'Compare AV receivers by channels, power and price',
    description: 'AV receivers and processors side by side: channels, watts, Dolby Atmos, HDMI 2.1, room correction and price. Check one against your speakers.',
  },
  amplifier: {
    title: 'Compare home theater power amplifiers by channels and watts',
    description: 'Multichannel power amplifiers side by side: channels, watts into 8 and 4 ohms, inputs and price. Add power or channels to your receiver.',
  },
  speaker: {
    title: 'Compare home theater speakers by type, sensitivity and price',
    description: 'Tower, bookshelf, center, surround and Atmos height speakers side by side: sensitivity, impedance, frequency response and price.',
  },
  subwoofer: {
    title: 'Compare subwoofers by size, extension and price',
    description: 'Sealed and ported home theater subwoofers side by side: driver size, low-frequency extension, power and price.',
  },
  soundbar: {
    title: 'Compare soundbars by channels, Atmos and price',
    description: 'Soundbars side by side: channels, Dolby Atmos, included subwoofer and surrounds, eARC and price.',
  },
  source: {
    title: 'Compare streamers, 4K Blu-ray players and consoles',
    description: 'Streamers, 4K Blu-ray players and game consoles side by side: resolution, HDR formats, audio support and price.',
  },
}

export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ category: c.slug }))
}

export async function generateMetadata({ params }: PageProps<'/products/[category]'>): Promise<Metadata> {
  const { category } = await params
  const meta = categoryBySlug(category)
  if (!meta) return { title: 'Not found' }
  return pageMetadata({ path: `/products/${category}`, ...SEARCH[meta.key] })
}

/**
 * Params are read inside Suspense so every category link shares one App Shell (instant
 * navigations); the prerendered category pages fill it straight away.
 */
export default function CategoryPage({ params }: PageProps<'/products/[category]'>) {
  return (
    <Suspense fallback={<CategoryPageSkeleton />}>
      <CategoryView params={params} />
    </Suspense>
  )
}

function CategoryPageSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 pb-20 sm:px-6 lg:px-8 lg:pt-10" role="status" aria-busy="true">
      <span className="sr-only">Loading parts</span>
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mt-4 h-8 w-48 sm:h-9" />
      <Skeleton className="mt-3 h-4 w-full max-w-md" />
      <div className="mt-10 space-y-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    </div>
  )
}

async function CategoryView({ params }: Pick<PageProps<'/products/[category]'>, 'params'>) {
  const { category } = await params
  const meta = categoryBySlug(category)
  if (!meta) notFound()

  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 pb-20 sm:px-6 lg:px-8 lg:pt-10">
      <JsonLd data={breadcrumbJsonLd([{ name: 'Parts', path: '/products' }, { name: meta.plural, path: `/products/${meta.slug}` }])} />
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm/5 text-fg-muted">
        <NextLink href="/products" className="rounded-sm transition-colors hover:text-fg">
          Parts
        </NextLink>
        <ChevronRight aria-hidden="true" className="size-3.5 text-fg-subtle" />
        <span aria-current="page" className="text-fg-subtle">
          {meta.plural}
        </span>
      </nav>
      <h1 className="mt-3 text-3xl/9 font-semibold tracking-[-0.03em] text-fg sm:text-4xl/10">{meta.plural}</h1>
      <p className="mt-2 max-w-2xl text-base/7 text-pretty text-fg-muted">{meta.description}</p>

      <div className="mt-8">
        <Suspense fallback={<CategoryBrowserSkeleton category={meta.key} />}>
          <ServerRows category={meta.key} />
        </Suspense>
      </div>
    </div>
  )
}

/**
 * Rows come from the server (cached), so the HTML lists products. The URL-aware browser reads
 * filters from search params, so it sits in its own boundary whose fallback is the same browser in
 * its default state: the static shell holds the unfiltered table, then the filtered one streams in.
 * A failed server read falls back to the client query and its skeleton.
 */
async function ServerRows({ category }: { category: Category }) {
  // The browser needs the whole category to filter; start that download with the page.
  preload(catalogUrl(category), { as: 'fetch', crossOrigin: 'anonymous' })
  const rows = await getFirstRows(category).catch(() => undefined)
  return (
    <Suspense fallback={rows ? <CategoryBrowserStatic category={category} rows={rows} /> : <CategoryBrowserSkeleton category={category} />}>
      <CategoryBrowser category={category} initialRows={rows} />
    </Suspense>
  )
}
