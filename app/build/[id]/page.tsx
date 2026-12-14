import { Suspense } from 'react'
import { OpenBuild } from '@/components/build/open-build'

/** /build/<id>: make one of your builds the current one, then show it at /build. */
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      {params.then(({ id }) => (
        <OpenBuild id={id} />
      ))}
    </Suspense>
  )
}
