import type { Metadata } from 'next'
import { Suspense } from 'react'
import { SharedBuild } from '@/components/build/shared-build'

export const metadata: Metadata = {
  title: 'Shared build',
  description: 'A home theater build on HT Part Picker. View the parts, check compatibility and clone it.',
}

export default function Page({ params }: { params: Promise<{ shareId: string }> }) {
  return (
    <Suspense fallback={null}>
      {params.then(({ shareId }) => (
        <SharedBuild shareId={shareId} />
      ))}
    </Suspense>
  )
}
