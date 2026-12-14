'use client'

import { useCallback, useSyncExternalStore } from 'react'
import { CATEGORY_BY_KEY, type Category } from '@/lib/catalog'

/**
 * Parts picked for comparison, per category (up to 4 each), so a half-built comparison of
 * receivers survives a detour to the speakers table. Kept in localStorage when it is available,
 * in memory otherwise; every tab stays in sync through the storage event.
 */

export const COMPARE_MAX = 4

export type CompareItem = { id: string; name: string; brand: string; imageUrl: string | null }
type CompareMap = Partial<Record<Category, CompareItem[]>>

const KEY = 'ht-compare-v1'
const EMPTY: CompareMap = {}
let memory: CompareMap = EMPTY
let loaded = false
const listeners = new Set<() => void>()

function isItem(x: unknown): x is CompareItem {
  if (!x || typeof x !== 'object') return false
  const o = x as Record<string, unknown>
  return typeof o.id === 'string' && typeof o.name === 'string' && typeof o.brand === 'string'
}

/**
 * Stored JSON is untrusted (stale shape, hand edits): keep per category only an array of
 * well-formed items, deduped and capped, and drop everything else.
 */
export function sanitize(raw: unknown): CompareMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return EMPTY
  const out: CompareMap = {}
  for (const [cat, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!(cat in CATEGORY_BY_KEY) || !Array.isArray(value)) continue
    const seen = new Set<string>()
    const items: CompareItem[] = []
    for (const v of value) {
      if (!isItem(v) || seen.has(v.id)) continue
      seen.add(v.id)
      const img = (v as { imageUrl?: unknown }).imageUrl
      items.push({ id: v.id, name: v.name, brand: v.brand, imageUrl: typeof img === 'string' ? img : null })
      if (items.length === COMPARE_MAX) break
    }
    if (items.length > 0) out[cat as Category] = items
  }
  return out
}

function read(): CompareMap {
  if (loaded) return memory
  loaded = true
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      memory = sanitize(parsed)
    }
  } catch {
    // Storage blocked or bad JSON: start empty.
  }
  return memory
}

function write(next: CompareMap) {
  memory = next
  loaded = true
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Keep the in-memory copy.
  }
  for (const l of listeners) l()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return
    loaded = false
    read()
    listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

const NONE: CompareItem[] = []

export function useCompare(category: Category) {
  const map = useSyncExternalStore(subscribe, read, () => EMPTY)
  const items = map[category] ?? NONE

  const toggle = useCallback(
    (item: CompareItem): 'added' | 'removed' | 'full' => {
      const current = read()[category] ?? []
      if (current.some((x) => x.id === item.id)) {
        write({ ...read(), [category]: current.filter((x) => x.id !== item.id) })
        return 'removed'
      }
      if (current.length >= COMPARE_MAX) return 'full'
      write({ ...read(), [category]: [...current, item] })
      return 'added'
    },
    [category]
  )

  const remove = useCallback(
    (id: string) => {
      const current = read()[category] ?? []
      write({ ...read(), [category]: current.filter((x) => x.id !== id) })
    },
    [category]
  )

  const clear = useCallback(() => write({ ...read(), [category]: [] }), [category])

  return { items, toggle, remove, clear, isFull: items.length >= COMPARE_MAX }
}

/** Replace the stored list for a category (the compare page keeps the tray in step with its columns). */
export function setCompareItems(category: Category, items: CompareItem[]) {
  write({ ...read(), [category]: items.slice(0, COMPARE_MAX) })
}

export function compareHref(items: readonly { id: string }[]): string {
  return `/compare?ids=${items.map((i) => i.id).join(',')}`
}
