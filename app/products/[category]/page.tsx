import type { Metadata } from 'next'
import NextLink from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { CategoryBrowser, CategoryBrowserSkeleton, CategoryBrowserStatic } from '@/components/browse/category-browser'
import { Skeleton } from '@/components/ui/skeleton'
import { CATEGORIES, categoryBySlug, type Category } from '@/lib/catalog'
import { getCategoryRows } from '../data'

export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ category: c.slug }))
}

export async function generateMetadata({ params }: PageProps<'/products/[category]'>): Promise<Metadata> {
  const { category } = await params
  const meta = categoryBySlug(category)
  if (!meta) return { title: 'Not found' }
  return { title: meta.plural, description: meta.description }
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
    <div className="mx-auto max-w-7xl px-4 pt-6 pb-16 sm:px-6 lg:px-8 lg:pt-8" role="status" aria-busy="true">
      <span className="sr-only">Loading parts</span>
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mt-3.5 h-7 w-40 sm:h-8" />
      <Skeleton className="mt-3 h-4 w-full max-w-md" />
      <div className="mt-8 space-y-3">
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
    <div className="mx-auto max-w-7xl px-4 pt-6 pb-16 sm:px-6 lg:px-8 lg:pt-8">
      <nav aria-label="Breadcrumb" className="text-sm/5 text-fg-subtle">
        <NextLink href="/products" className="rounded transition-colors hover:text-fg">
          Parts
        </NextLink>
        <span aria-hidden="true" className="px-1.5">
          /
        </span>
        <span aria-current="page" className="text-fg-muted">
          {meta.plural}
        </span>
      </nav>
      <h1 className="mt-2 text-2xl/8 font-semibold tracking-[-0.02em] text-fg sm:text-3xl/9">{meta.plural}</h1>
      <p className="mt-1 max-w-2xl text-sm/6 text-pretty text-fg-muted sm:text-base/7">{meta.description}</p>

      <div className="mt-6">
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
  const rows = await getCategoryRows(category).catch(() => undefined)
  return (
    <Suspense fallback={rows ? <CategoryBrowserStatic category={category} rows={rows} /> : <CategoryBrowserSkeleton category={category} />}>
      <CategoryBrowser category={category} initialRows={rows} />
    </Suspense>
  )
}
