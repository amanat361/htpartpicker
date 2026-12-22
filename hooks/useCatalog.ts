'use client'

import { useEffect, useState } from 'react'
import type { LeanProduct } from '@/components/browse/model'
import type { Category } from '@/lib/catalog'
import { catalogUrl } from '@/lib/catalog/url'

type Key = Category | 'all'

/** One request per category per page load, shared by every component that asks. */
const requests = new Map<Key, Promise<LeanProduct[]>>()
const loaded = new Map<Key, LeanProduct[]>()

function load(key: Key): Promise<LeanProduct[]> {
  let request = requests.get(key)
  if (!request) {
    request = fetch(catalogUrl(key))
      .then(async (res) => {
        if (!res.ok) throw new Error(`Catalog ${key}: HTTP ${res.status}`)
        const rows = (await res.json()) as LeanProduct[]
        loaded.set(key, rows)
        return rows
      })
      .catch((e: unknown) => {
        requests.delete(key)
        throw e
      })
    requests.set(key, request)
  }
  return request
}

/** Catalog rows, undefined while they load. Throws to the nearest error boundary if they can't. */
export function useCatalog(key: Key): LeanProduct[] | undefined {
  const [, render] = useState(0)
  const [error, setError] = useState<unknown>(null)
  useEffect(() => {
    if (loaded.has(key)) return
    let live = true
    load(key).then(
      () => live && render((n) => n + 1),
      (e: unknown) => live && setError(e)
    )
    return () => {
      live = false
    }
  }, [key])
  if (error) throw error
  // Read during render only after mount fetched it; the server never fills this map.
  return loaded.get(key)
}
