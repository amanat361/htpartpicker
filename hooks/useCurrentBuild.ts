'use client'

/**
 * The visitor's current build: the one the header's "My build" button, the
 * /build page and every "Add to build" button act on.
 *
 * - The current build id lives in localStorage (every access wrapped, so a
 *   blocked store just means "use the most recent build"). Every hook
 *   instance in the tab shares it through a tiny external store, and other
 *   tabs follow through the `storage` event.
 * - The server picks the build (convex/buildView.ts `current`): the
 *   remembered id when the viewer owns it, else their most recent build.
 * - `ensureBuild()` signs a brand new visitor in anonymously and creates the
 *   build on the first write; nothing is created by just looking.
 * - qty, finish, remove, replace, rename, layout and clear are optimistic, so the
 *   list reacts on the click.
 */
import { useConvex, useConvexAuth, useMutation, useQuery } from 'convex/react'
import type { OptimisticLocalStore } from 'convex/browser'
import type { FunctionReturnType } from 'convex/server'
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { joinLines, SOUNDBAR_LAYOUT, type BuildWithLines } from '@/components/build/model'
import { useEnsureSession } from '@/lib/auth/client'
import { DEFAULT_LAYOUT } from '@/lib/catalog/layout'
import type { Slot } from '@/lib/catalog/types'

// ---------------------------------------------------------------------------
// Remembered id (shared across hook instances and tabs)
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'ht-current-build'
const listeners = new Set<() => void>()
let memoryId: string | null = null
let loaded = false

function readStored(): string | null {
  if (!loaded) {
    loaded = true
    try {
      memoryId = window.localStorage.getItem(STORAGE_KEY)
    } catch {
      // Storage blocked: fall back to the most recent build.
    }
  }
  return memoryId
}

/** Make `id` the current build in this tab (and others). null forgets it. */
export function setCurrentBuildId(id: string | null) {
  memoryId = id
  loaded = true
  try {
    if (id === null) window.localStorage.removeItem(STORAGE_KEY)
    else window.localStorage.setItem(STORAGE_KEY, id)
  } catch {
    // Storage blocked: the id lives for this page view only.
  }
  for (const l of listeners) l()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return
    memoryId = e.newValue
    listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function useCurrentBuildId(): string | null {
  return useSyncExternalStore(subscribe, readStored, () => null)
}

// ---------------------------------------------------------------------------
// Optimistic helpers
// ---------------------------------------------------------------------------

type View = NonNullable<FunctionReturnType<typeof api.buildView.current>>
type Build = View['build']

/** Apply `patch` to every loaded copy of build `id` in the current-build and shared queries. */
function patchBuild(store: OptimisticLocalStore, id: Id<'builds'>, patch: (b: Build) => Build) {
  for (const { args, value } of store.getAllQueries(api.buildView.current)) {
    if (value && value.build._id === id) {
      store.setQuery(api.buildView.current, args, { ...value, build: patch(value.build) })
    }
  }
  for (const { args, value } of store.getAllQueries(api.buildView.shared)) {
    if (value && value.build._id === id) {
      store.setQuery(api.buildView.shared, args, { ...value, build: patch(value.build) })
    }
  }
}

const same = (slot: Slot, productId: Id<'products'>) => (i: { slot: Slot; productId: Id<'products'> }) =>
  i.slot === slot && i.productId === productId

/** Shared single creation promise so two quick adds don't make two builds. */
let creating: Promise<Id<'builds'>> | null = null

// ---------------------------------------------------------------------------
// The hook
// ---------------------------------------------------------------------------

export type CurrentBuild = {
  /** undefined while loading, null when the visitor has no build yet. */
  build: BuildWithLines | null | undefined
  isLoading: boolean
  /** The build's id, creating the build (and an anonymous session) when there is none. */
  ensureBuild(layout?: string, name?: string): Promise<Id<'builds'>>
  add(slot: Slot, productId: Id<'products'>, qty?: number, finish?: string): Promise<void>
  remove(slot: Slot, productId: Id<'products'>): Promise<void>
  setQty(slot: Slot, productId: Id<'products'>, qty: number): Promise<void>
  setFinish(slot: Slot, productId: Id<'products'>, finish: string): Promise<void>
  replace(slot: Slot, oldProductId: Id<'products'>, newProductId: Id<'products'>): Promise<void>
  rename(name: string): Promise<void>
  setLayout(layout: string): Promise<void>
  clear(): Promise<void>
}

export function useCurrentBuild(): CurrentBuild {
  const { isAuthenticated, isLoading: authLoading } = useConvexAuth()
  const storedId = useCurrentBuildId()
  const ensureSession = useEnsureSession()

  const convex = useConvex()
  const args = storedId === null ? {} : { preferredId: storedId }
  const live = useQuery(api.buildView.current, isAuthenticated ? args : 'skip')
  // Keep the last result while new args load (switching builds, or the
  // fallback id being remembered), so the list never blanks.
  const last = useRef(live)
  if (live !== undefined) last.current = live
  // Signed out (or switching accounts): never show the previous viewer's build.
  if (!isAuthenticated) last.current = undefined
  const view = isAuthenticated ? (live ?? last.current) : undefined

  const build = useMemo<BuildWithLines | null | undefined>(() => {
    if (authLoading) return undefined
    if (!isAuthenticated) return null
    if (view === undefined) return undefined
    if (view === null) return null
    return { ...view.build, lines: joinLines(view.build, view.products) }
  }, [authLoading, isAuthenticated, view])

  // Remember the build the server fell back to, so later reads are direct.
  // Only from a live result: the held-over one may be the build we just left.
  const resolvedId = live?.build._id ?? null
  useEffect(() => {
    if (resolvedId !== null && resolvedId !== storedId) setCurrentBuildId(resolvedId)
  }, [resolvedId, storedId])

  const create = useMutation(api.builds.create)
  const soundbar = useMutation(api.buildView.setSoundbarSetup).withOptimisticUpdate((store, args) =>
    patchBuild(store, args.id, (b) => ({ ...b, layout: SOUNDBAR_LAYOUT }))
  )
  const addItem = useMutation(api.builds.addItem)
  const removeItem = useMutation(api.builds.removeItem).withOptimisticUpdate((store, args) =>
    patchBuild(store, args.id, (b) => ({ ...b, items: b.items.filter((i) => !same(args.slot, args.productId)(i)) }))
  )
  const setQtyM = useMutation(api.builds.setQty).withOptimisticUpdate((store, args) =>
    patchBuild(store, args.id, (b) => ({
      ...b,
      items: b.items.map((i) => (same(args.slot, args.productId)(i) ? { ...i, qty: args.qty } : i)),
    }))
  )
  const setFinishM = useMutation(api.builds.setFinish).withOptimisticUpdate((store, args) =>
    patchBuild(store, args.id, (b) => ({
      ...b,
      items: b.items.map((i) => (same(args.slot, args.productId)(i) ? { ...i, finish: args.finish ?? undefined } : i)),
    }))
  )
  const replaceItem = useMutation(api.builds.replaceItem)
  const renameM = useMutation(api.builds.rename).withOptimisticUpdate((store, args) =>
    patchBuild(store, args.id, (b) => ({ ...b, name: args.name.trim() || b.name }))
  )
  const setLayoutM = useMutation(api.builds.setLayout).withOptimisticUpdate((store, args) =>
    patchBuild(store, args.id, (b) => ({ ...b, layout: args.layout }))
  )
  const clearM = useMutation(api.builds.clear).withOptimisticUpdate((store, args) =>
    patchBuild(store, args.id, (b) => ({ ...b, items: [] }))
  )

  const buildId = build?._id ?? null

  const ensureBuild = useCallback(
    async (layout?: string, name?: string): Promise<Id<'builds'>> => {
      if (buildId !== null) return buildId
      if (creating === null) {
        creating = (async () => {
          await ensureSession()
          // The visitor may already have a build that simply hasn't loaded yet.
          const remembered = readStored()
          const existing = await convex.query(api.buildView.current, remembered === null ? {} : { preferredId: remembered })
          if (existing !== null) {
            setCurrentBuildId(existing.build._id)
            return existing.build._id
          }
          const numeric = layout && layout !== SOUNDBAR_LAYOUT ? layout : DEFAULT_LAYOUT
          const label = name ?? (layout === SOUNDBAR_LAYOUT ? 'Soundbar build' : undefined)
          const { id } = await create({ layout: numeric, ...(label ? { name: label } : {}) })
          if (layout === SOUNDBAR_LAYOUT) await soundbar({ id })
          setCurrentBuildId(id)
          return id
        })().finally(() => {
          creating = null
        })
      }
      return await creating
    },
    [buildId, ensureSession, convex, create, soundbar]
  )

  const requireId = useCallback(() => {
    if (buildId === null) throw new Error('No build yet')
    return buildId
  }, [buildId])

  return {
    build,
    isLoading: build === undefined,
    ensureBuild,
    add: useCallback(
      async (slot, productId, qty, finish) => {
        const id = await ensureBuild()
        await addItem({ id, slot, productId, ...(qty === undefined ? {} : { qty }), ...(finish === undefined ? {} : { finish }) })
      },
      [ensureBuild, addItem]
    ),
    remove: useCallback(
      async (slot, productId) => {
        await removeItem({ id: requireId(), slot, productId })
      },
      [requireId, removeItem]
    ),
    setQty: useCallback(
      async (slot, productId, qty) => {
        await setQtyM({ id: requireId(), slot, productId, qty })
      },
      [requireId, setQtyM]
    ),
    setFinish: useCallback(
      async (slot, productId, finish) => {
        await setFinishM({ id: requireId(), slot, productId, finish })
      },
      [requireId, setFinishM]
    ),
    replace: useCallback(
      async (slot, oldProductId, newProductId) => {
        await replaceItem({ id: requireId(), slot, oldProductId, newProductId })
      },
      [requireId, replaceItem]
    ),
    rename: useCallback(
      async (name) => {
        await renameM({ id: requireId(), name })
      },
      [requireId, renameM]
    ),
    setLayout: useCallback(
      async (layout) => {
        const id = requireId()
        if (layout === SOUNDBAR_LAYOUT) await soundbar({ id })
        else await setLayoutM({ id, layout })
      },
      [requireId, soundbar, setLayoutM]
    ),
    clear: useCallback(async () => {
      await clearM({ id: requireId() })
    }, [requireId, clearM]),
  }
}
