'use client'

/**
 * The header's "My build" button reads the current build through this hook:
 * - itemCount: parts in the build, counting each speaker pair or sub as one line item
 * - total: sum of best prices in USD (msrp when unpriced), or null while unknown
 * - href: where the button goes (always /build, which shows the current build)
 * - isLoading: true until the first value arrives, so the button can hold its size
 */
import { useMemo } from 'react'
import { totalsOf } from '@/components/build/model'
import { useCurrentBuild } from '@/hooks/useCurrentBuild'

export type BuildSummary = {
  itemCount: number
  total: number | null
  href: string
  isLoading: boolean
}

export function useBuildSummary(): BuildSummary {
  const { build, isLoading } = useCurrentBuild()
  return useMemo(() => {
    if (!build) return { itemCount: 0, total: null, href: '/build', isLoading }
    const t = totalsOf(build.lines)
    return { itemCount: t.parts, total: t.priced > 0 ? t.total : null, href: '/build', isLoading: false }
  }, [build, isLoading])
}
