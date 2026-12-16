'use client'

/**
 * Gear the visitor already owns, per build. Owned parts stay in the build (so compatibility still
 * checks them) but drop out of what is left to buy. Kept in this browser's localStorage, keyed by
 * build id; a build the guided builder made seeds it from its "Already own: ..." note so it shows
 * up on any device.
 */
import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { lineCost } from '@/lib/build/cost'
import type { BuildLine } from './model'

const PREFIX = 'ht-owned:'
const listeners = new Set<() => void>()
const cache = new Map<string, string>()

function read(buildId: string): string {
  if (cache.has(buildId)) return cache.get(buildId)!
  let raw = ''
  try {
    raw = window.localStorage.getItem(PREFIX + buildId) ?? ''
  } catch {
    // Storage blocked: owned marks last for this page view.
  }
  cache.set(buildId, raw)
  return raw
}

function write(buildId: string, ids: readonly string[]) {
  const raw = JSON.stringify([...new Set(ids)])
  cache.set(buildId, raw)
  try {
    window.localStorage.setItem(PREFIX + buildId, raw)
  } catch {
    // Storage blocked: kept in memory only.
  }
  for (const l of listeners) l()
}

function parse(raw: string): string[] | null {
  if (!raw) return null
  try {
    const v: unknown = JSON.parse(raw)
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : null
  } catch {
    return null
  }
}

/** Mark parts as owned in a build (the guided builder calls this for the build it creates). */
export function markOwned(buildId: string, productIds: readonly string[]) {
  if (productIds.length === 0) return
  write(buildId, [...(parse(read(buildId)) ?? []), ...productIds])
}

/** Parts named in a guided build's "Already own: A, B." note, for builds with no marks yet. */
function fromNotes(notes: string | undefined, lines: readonly BuildLine[]): string[] {
  const m = notes?.match(/Already own: (.+?)\. /)
  if (!m) return []
  const names = m[1]!.split(', ')
  return lines.filter((l) => names.includes(l.product.name)).map((l) => l.product._id)
}

function subscribe(l: () => void) {
  listeners.add(l)
  const onStorage = (e: StorageEvent) => {
    if (e.key?.startsWith(PREFIX)) {
      cache.delete(e.key.slice(PREFIX.length))
      l()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(l)
    window.removeEventListener('storage', onStorage)
  }
}

export type Owned = {
  has(productId: string): boolean
  toggle(productId: string): void
  /** What the owned parts in this build would cost. */
  value: number
  count: number
}

export function useOwned(buildId: string | null, lines: readonly BuildLine[], notes?: string): Owned {
  const raw = useSyncExternalStore(
    subscribe,
    () => (buildId ? read(buildId) : ''),
    () => ''
  )
  const ids = useMemo(() => {
    const stored = parse(raw)
    return new Set(stored ?? fromNotes(notes, lines))
  }, [raw, notes, lines])

  const toggle = useCallback(
    (productId: string) => {
      if (!buildId) return
      const next = new Set(ids)
      if (next.has(productId)) next.delete(productId)
      else next.add(productId)
      write(buildId, [...next])
    },
    [buildId, ids]
  )

  return useMemo(() => {
    const owned = lines.filter((l) => ids.has(l.product._id))
    return {
      has: (id: string) => ids.has(id),
      toggle,
      value: owned.reduce((n, l) => n + (lineCost(l) ?? 0), 0),
      count: owned.length,
    }
  }, [ids, lines, toggle])
}
