'use client'

import { useCallback, useSyncExternalStore } from 'react'
import type { Category } from '@/lib/catalog'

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

function read(): CompareMap {
  if (loaded) return memory
  loaded = true
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (parsed && typeof parsed === 'object') memory = parsed as CompareMap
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
