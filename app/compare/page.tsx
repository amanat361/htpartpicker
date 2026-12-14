import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CompareFallback, CompareView } from '@/components/compare/compare-view'

export const metadata: Metadata = {
  title: 'Compare parts',
  description: 'Specs and prices side by side, with the differences and the best values marked.',
}

export default function ComparePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 pb-20 sm:px-6 lg:px-8 lg:pt-10">
      <h1 className="text-2xl/8 font-semibold tracking-[-0.02em] text-fg sm:text-3xl/9">Compare parts</h1>
      <div className="mt-6">
        {/* The part list comes from ?ids=, which is only known in the browser. */}
        <Suspense fallback={<CompareFallback />}>
          <CompareView />
        </Suspense>
      </div>
    </div>
  )
}
