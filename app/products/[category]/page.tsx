import type { Metadata } from 'next'
import NextLink from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { CategoryBrowser, CategoryBrowserSkeleton } from '@/components/browse/category-browser'
import { Skeleton } from '@/components/ui/skeleton'
import { CATEGORIES, categoryBySlug } from '@/lib/catalog'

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
        {/* The browser reads filters from the URL, so it streams in after the static header. */}
        <Suspense fallback={<CategoryBrowserSkeleton category={meta.key} />}>
          <CategoryBrowser category={meta.key} />
        </Suspense>
      </div>
    </div>
  )
}
