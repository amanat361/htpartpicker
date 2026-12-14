'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { setCurrentBuildId } from '@/hooks/useCurrentBuild'
import { BuildPage } from './build-page'

/**
 * Remember `id` as the current build and move to /build. The server ignores
 * ids the viewer doesn't own and falls back to their most recent build.
 */
export function OpenBuild({ id }: { id: string }) {
  const router = useRouter()
  useEffect(() => {
    setCurrentBuildId(id)
    router.replace('/build')
  }, [id, router])
  return <BuildPage />
}
