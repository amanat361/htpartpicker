'use client'

import { useCallback, useMemo } from 'react'
import { useCurrentBuild } from '@/hooks/useCurrentBuild'
import { checkCandidate, type BuildContext, type Issue } from '@/lib/compat'
import type { Slot } from '@/lib/catalog'
import { pickSlot } from '@/components/build/add-to-build'
import type { LeanProduct } from './model'

export type CompatStatus = 'compatible' | 'warning' | 'incompatible'
export type CompatResult = { status: CompatStatus; issues: Issue[]; slot: Slot }

/**
 * The slot a browsed product would go into in this build: the same pick "Add to build" makes
 * (an open slot the layout uses first), so the status dot matches what adding it would do.
 */
export function likelySlot(product: LeanProduct, ctx: BuildContext | null, preferred?: Slot): Slot | null {
  return pickSlot(product, ctx, preferred).slot
}

/**
 * Compatibility of every row with the viewer's current build. `active` is false when there is no
 * build (or it has no parts), and the table then hides the status column and the switch.
 */
export function useCompat(rows: readonly LeanProduct[] | undefined, preferred?: Slot) {
  const { build, isLoading } = useCurrentBuild()

  const ctx = useMemo<BuildContext | null>(() => {
    if (!build || build.lines.length === 0) return null
    return {
      layout: build.layout,
      lines: build.lines,
      room: build.room,
    }
  }, [build])

  const results = useMemo(() => {
    const map = new Map<string, CompatResult>()
    if (!ctx || !rows) return map
    for (const p of rows) {
      const slot = likelySlot(p, ctx, preferred)
      if (!slot) continue
      try {
        const r = checkCandidate(ctx, p, slot)
        map.set(p._id, { status: r.status, issues: r.issues, slot })
      } catch {
        // A rule that throws on odd data must not take the table down; treat as unknown.
      }
    }
    return map
  }, [ctx, rows, preferred])

  const isOk = useCallback((p: LeanProduct) => results.get(p._id)?.status !== 'incompatible', [results])

  return {
    active: ctx !== null,
    isLoading,
    buildName: build?.name ?? null,
    results,
    /** True unless the row is known to be incompatible. Stable while the results are. */
    isOk,
  }
}
