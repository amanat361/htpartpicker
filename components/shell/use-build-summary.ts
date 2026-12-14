'use client'

/**
 * STUB, filled by phase 3.
 *
 * The header's "My build" button reads the current build through this hook. Phase 3 replaces the
 * body with the real source (hooks/useCurrentBuild.ts) and keeps the return shape:
 * - itemCount: parts in the build, counting each speaker pair or sub as one line item
 * - total: sum of best prices in USD, or null while unknown
 * - href: where the button goes (the current build, or /build for a new one)
 * - isLoading: true until the first value arrives, so the button can hold its size
 */
export type BuildSummary = {
  itemCount: number
  total: number | null
  href: string
  isLoading: boolean
}

export function useBuildSummary(): BuildSummary {
  return { itemCount: 0, total: null, href: '/build', isLoading: false }
}
