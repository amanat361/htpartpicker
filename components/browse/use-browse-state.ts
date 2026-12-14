'use client'

import { useSearchParams } from 'next/navigation'
import { useCallback, useMemo } from 'react'
import type { Category } from '@/lib/catalog'
import { isSlot, type Slot } from '@/lib/catalog/types'
import { parseState, serializeState, type BrowseState } from './model'

/**
 * Browse filters live in the URL so a filtered table is a shareable link. Reads come from
 * `useSearchParams` (callers must sit inside <Suspense>), writes go through history.replaceState,
 * which Next folds into the router without a server round trip or a history entry per click.
 */
export function useBrowseState(category: Category) {
  const params = useSearchParams()
  const state = useMemo(() => parseState(category, new URLSearchParams(params.toString())), [category, params])

  const setState = useCallback(
    (next: BrowseState | ((prev: BrowseState) => BrowseState)) => {
      // Read the live URL, not the render-time copy, so quick successive updates compose.
      const live = new URLSearchParams(window.location.search)
      const prev = parseState(category, live)
      const value = typeof next === 'function' ? next(prev) : next
      const qs = serializeState(category, value, live)
      const url = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`
      if (url !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
        window.history.replaceState(null, '', url)
      }
    },
    [category]
  )

  // The build page's "Choose surrounds" links add `?slot=`; it pins where a part goes and which
  // slot the compat column checks against. setState carries it through filter changes.
  const slotRaw = params.get('slot')
  const slot: Slot | undefined = slotRaw && isSlot(slotRaw) ? slotRaw : undefined

  return [state, setState, slot] as const
}
