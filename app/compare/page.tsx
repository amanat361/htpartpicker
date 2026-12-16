import { pageMetadata } from '@/lib/seo'
import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CompareFallback, CompareView } from '@/components/compare/compare-view'

export const metadata: Metadata = pageMetadata({
  path: '/compare',
  title: 'Compare parts',
  description: 'Specs and prices side by side, with the differences and the best values marked.',
})

export default function ComparePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 pb-24 sm:px-6 lg:px-8 lg:pt-10">
      <h1 className="text-3xl/9 font-semibold tracking-[-0.03em] text-fg sm:text-4xl/10">Compare parts</h1>
      <p className="mt-2 max-w-2xl text-base/7 text-pretty text-fg-muted">Specs and prices side by side, best values marked.</p>
      <div className="mt-8">
        {/* The part list comes from ?ids=, which is only known in the browser. */}
        <Suspense fallback={<CompareFallback />}>
          <CompareView />
        </Suspense>
      </div>
    </div>
  )
}
