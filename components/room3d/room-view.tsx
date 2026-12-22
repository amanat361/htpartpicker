'use client'

import { ChevronRight, Lightbulb, LightbulbOff, Maximize2, Minimize2, Minus, Plus } from 'lucide-react'
import NextLink from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { BuildLine } from '@/components/build/model'
import { Skeleton } from '@/components/ui/skeleton'
import { resolveFinish } from '@/lib/catalog/finish'
import type { Slot } from '@/lib/catalog/types'
import type { DisplayType } from '@/lib/planner/state'
import type { Plan } from '@/lib/planner/plan'
import { layoutRoom, type Placed, type RoomLine } from '@/lib/room3d/layout'
import type { Recipe } from '@/lib/room3d/recipe'
import { fromSpecs } from '@/lib/room3d/resolve'
import { Room, type View } from '@/lib/room3d/room'
import { cn } from '@/lib/ui/cn'

export type RoomViewProps = {
  plan: Plan
  lines: readonly BuildLine[]
  displayType: DisplayType
  sizeIn: number
  /** A soundbar setup has no separate speakers. */
  soundbar?: boolean
}

const VIEWS: { value: View; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'seat', label: 'Your seat' },
  { value: 'top', label: 'Top' },
]

const recipes = new Map<string, Recipe>()

/** Recipes for these products; the ones the server doesn't have are drawn from their specs. Null while loading. */
function useRecipes(lines: readonly BuildLine[]): RoomLine[] | null {
  const slugs = [...new Set(lines.map((l) => l.product.slug))].sort().join()
  const [ready, setReady] = useState<string | null>(null)
  useEffect(() => {
    const missing = slugs.split(',').filter((s) => s && !recipes.has(s))
    if (missing.length === 0) return setReady(slugs)
    let live = true
    fetch(`/api/models?slugs=${missing.join()}`)
      .then((r) => (r.ok ? (r.json() as Promise<Record<string, Recipe>>) : {}))
      .then((got) => Object.entries(got as Record<string, Recipe>).forEach(([s, r]) => recipes.set(s, r)))
      .catch(() => {}) // offline: specs are enough to draw something close
      .finally(() => live && setReady(slugs))
    return () => {
      live = false
    }
  }, [slugs])
  return useMemo(() => {
    if (ready === null) return null
    return lines
      .filter((l) => ready.split(',').includes(l.product.slug))
      .map(({ slot, qty, product: p, finish }) => {
        const specs = p.specs as Record<string, unknown>
        return { slot, qty, slug: p.slug, name: p.name, category: p.category, specs, finish: resolveFinish(p, finish).name ?? undefined, recipe: recipes.get(p.slug) ?? fromSpecs({ slug: p.slug, category: p.category, brand: p.brand, name: p.name, specs }).recipe }
      })
  }, [lines, ready])
}

const isDark = () => document.documentElement.dataset.theme === 'dark'
const accent = () => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()

/** three.js reads hex and rgb, not oklch. */
function rgb(css: string): string {
  const g = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  g.fillStyle = css
  g.fillRect(0, 0, 1, 1)
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data
  return `rgb(${r}, ${gr}, ${b})`
}

export function RoomView({ plan, lines, displayType, sizeIn, soundbar }: RoomViewProps) {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const room = useRef<Room | null>(null)
  const [failed, setFailed] = useState(false)
  const [up, setUp] = useState(false)
  const [view, setView] = useState<View>('overview')
  const [lights, setLights] = useState(() => !isDark())
  const [big, setBig] = useState(false)
  /** The one-line how-to, until it has been used in this view. */
  const [hint, setHint] = useState(true)
  const [picked, setPicked] = useState<{ slot: Slot; name: string; slug: string | null; how: 'hover' | 'tap' } | null>(null)

  const parts = useRecipes(lines)
  const scene = useMemo(() => parts && layoutRoom(plan, parts, { displayType, sizeIn, soundbar }), [parts, plan, displayType, sizeIn, soundbar])

  const onPick = useCallback((p: Placed | null, how: 'hover' | 'tap') => {
    setPicked((was) => {
      // A tapped part stays named until something else is tapped.
      if (how === 'hover' && was?.how === 'tap') return was
      if (!p) return null
      if (how === 'hover' && was?.slot === p.slot && was.slug === p.slug && was.name === p.name) return was
      return { slot: p.slot, name: p.name, slug: p.slug, how }
    })
  }, [])

  useEffect(() => {
    let r: Room
    try {
      r = new Room(canvas.current!, { onPick }, rgb(accent()))
    } catch {
      setFailed(true) // no WebGL
      return
    }
    room.current = r
    setUp(true)
    const ro = new ResizeObserver(([e]) => r.resize(e!.contentRect.width, e!.contentRect.height))
    ro.observe(box.current!)
    const theme = new MutationObserver(() => {
      r.setAccent(rgb(accent()))
      setLights(!isDark())
    })
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => {
      ro.disconnect()
      theme.disconnect()
      r.dispose()
      room.current = null
      setUp(false)
    }
  }, [onPick])

  useEffect(() => {
    if (up && scene) room.current?.setScene(scene)
  }, [up, scene])
  useEffect(() => {
    if (up) room.current?.setLights(lights)
  }, [up, lights])
  useEffect(() => {
    room.current?.highlight(picked?.slot ?? null)
  }, [picked?.slot])

  // The page keeps scrolling over the room: only pinch or Ctrl zooms, unless it fills the window.
  useEffect(() => {
    const el = box.current!
    const wheel = (e: WheelEvent) => {
      if (!big && !e.ctrlKey && !e.metaKey) e.stopPropagation()
    }
    el.addEventListener('wheel', wheel, { capture: true })
    if (canvas.current) canvas.current.style.touchAction = big ? 'none' : 'pan-y'
    return () => el.removeEventListener('wheel', wheel, { capture: true })
  }, [big, up])

  useEffect(() => {
    if (!big) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setBig(false)
    window.addEventListener('keydown', esc)
    document.documentElement.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', esc)
      document.documentElement.style.overflow = ''
    }
  }, [big])

  const show = (v: View) => {
    setView(v)
    setHint(true)
    room.current?.go(v)
  }

  if (failed) return <p className="grid size-full place-items-center bg-raised px-6 text-center text-sm/6 text-fg-muted">Your browser can’t show 3D here. The top and side views below have the same layout.</p>

  return (
    <div className={cn('bg-raised', big ? 'fixed inset-0 z-50' : 'absolute inset-0')}>
      <div ref={box} className={cn('absolute inset-0 transition-colors duration-300', lights ? 'bg-raised' : 'bg-[oklch(0.17_0.025_270)]')}>
        <canvas
          ref={canvas}
          tabIndex={0}
          onPointerUp={() => setHint(false)}
          role="img"
          aria-label="Your room in 3D. Drag to turn it; the arrow keys work too."
          className="absolute inset-0 size-full rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset"
        />
      </div>
      {!scene && <Skeleton className="absolute inset-0 rounded-none" />}

      <div className="absolute top-3 left-3 flex rounded-lg bg-panel p-0.5 shadow-card" role="group" aria-label="View">
        {VIEWS.map((v) => (
          <button
            key={v.value}
            type="button"
            aria-pressed={view === v.value}
            onClick={() => show(v.value)}
            className={cn(
              'rounded-md px-3 py-1.5 text-sm/5 font-medium outline-none focus-visible:ring-2 focus-visible:ring-accent pointer-coarse:py-2',
              view === v.value ? 'bg-accent text-accent-fg' : 'text-fg-muted hover:text-fg'
            )}
          >
            {v.label}
          </button>
        ))}
      </div>

      <div className="absolute top-3 right-3 flex flex-col gap-2">
        <IconButton label={big ? 'Close full window' : 'Fill the window'} onClick={() => setBig(!big)}>
          {big ? <Minimize2 /> : <Maximize2 />}
        </IconButton>
        <IconButton label={lights ? 'Turn the lights off' : 'Turn the lights on'} onClick={() => setLights(!lights)}>
          {lights ? <Lightbulb /> : <LightbulbOff />}
        </IconButton>
      </div>
      <div className="absolute right-3 bottom-3 flex flex-col gap-2">
        <IconButton label="Zoom in" onClick={() => room.current?.zoom(0.8)}>
          <Plus />
        </IconButton>
        <IconButton label="Zoom out" onClick={() => room.current?.zoom(1.25)}>
          <Minus />
        </IconButton>
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 max-w-[calc(100%-5rem)]" aria-live="polite">
        {picked ? (
          picked.slug ? (
            <NextLink
              href={`/product/${picked.slug}`}
              prefetch={false}
              className="pointer-events-auto flex items-center gap-1 rounded-lg bg-panel px-3 py-1.5 text-sm/5 font-medium text-fg shadow-card pointer-coarse:py-2.5"
            >
              <span className="truncate">{picked.name}</span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-subtle" />
            </NextLink>
          ) : (
            <span className="block truncate rounded-lg bg-panel px-3 py-1.5 text-sm/5 text-fg-muted shadow-card">{picked.name}: not picked yet</span>
          )
        ) : (
          hint && (
            <span className="block rounded-lg bg-panel/90 px-2.5 py-1 text-xs/5 text-fg-muted shadow-card">
              {view === 'seat' ? 'Drag to look, tap the floor to walk' : 'Drag to turn the room'}
            </span>
          )
        )}
      </div>
    </div>
  )
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-9 place-items-center rounded-lg bg-panel text-fg-muted shadow-card outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-accent pointer-coarse:size-11 [&>svg]:size-4"
    >
      {children}
    </button>
  )
}
