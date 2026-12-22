'use client'

import { ChevronRight } from 'lucide-react'
import NextLink from 'next/link'
import { useEffect, useId, useState } from 'react'
import type { Slot } from '@/lib/catalog/types'
import { cn } from '@/lib/ui/cn'
import type { Spot, Starter } from './data'

/** The renders' width over height (ASPECT in scripts/scene/render.py). */
const W = 2050
const H = 1000

const src = (scene: string, look: 'day' | 'night', small: boolean) => `/landing/scene/${scene}-${look}${small ? '-sm' : ''}.webp`

/** Fetch the one file this theme and screen width will show. */
function load(scene: string): Promise<void> {
  const img = new Image()
  const look = document.documentElement.dataset.theme === 'dark' ? 'night' : 'day'
  img.src = src(scene, look, !window.matchMedia('(min-width: 40rem)').matches)
  return img.decode()
}

/**
 * The build in a room, path-traced ahead of time from models at the products' real sizes
 * (scripts/scene). Dark theme shows the same room with the lights off. The active part is lit and
 * the rest dimmed; pointing at a part in the room, or tapping it, does the same.
 */
export function RoomStage({
  starter,
  neighbors,
  active,
  onActive,
}: {
  starter: Starter
  /** The builds one step either way on the slider. */
  neighbors: (Starter | undefined)[]
  active: Slot | null
  onActive: (slot: Slot | null) => void
}) {
  // The room on screen stays up until the next one has loaded and faded in over it.
  const [shown, setShown] = useState(starter.scene)
  const [ready, setReady] = useState(starter.scene)
  const [warm, setWarm] = useState(false)
  useEffect(() => {
    let live = true
    const done = () => live && setReady(starter.scene)
    load(starter.scene).then(done, done)
    return () => {
      live = false
    }
  }, [starter.scene])
  // Once someone reaches for the slider, get the next stops too, so a drag never waits.
  const ahead = neighbors.map((n) => n?.scene).join(' ')
  useEffect(() => {
    if (warm) for (const scene of ahead.split(' ').filter(Boolean)) load(scene).catch(() => {})
  }, [warm, ahead])
  const scenes = [...new Set([shown, starter.scene])]
  const line = starter.lines.find((l) => l.slot === active)
  const lit = (active && starter.spots[active]) || []
  const spots = Object.entries(starter.spots)
    .flatMap(([slot, list]) => list.map((s) => ({ slot: slot as Slot, s })))
    .sort((a, b) => area(b.s) - area(a.s)) // small parts stay reachable in front of big ones

  return (
    <div
      className="relative aspect-[4/3] overflow-hidden bg-raised sm:aspect-[2.05]"
      onPointerEnter={() => setWarm(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && onActive(null)}
      // A tap on the bare room lets go of the part.
      onClick={(e) => !(e.target as Element).closest('a') && onActive(null)}
    >
      {/* Phones see the middle of the picture, larger. */}
      <div className="absolute inset-y-0 left-1/2 aspect-[2.05] h-full -translate-x-[47%] sm:-translate-x-1/2">
        {scenes.map((scene) => (
          <Room key={scene} scene={scene} visible={scene === shown || scene === ready} onShown={() => scene === starter.scene && setShown(scene)} />
        ))}
        <Dim spots={lit} />
        {spots.map(({ slot, s }, i) => {
          const part = starter.lines.find((l) => l.slot === slot)
          return (
            part && (
              <NextLink
                key={i}
                href={`/product/${part.slug}`}
                prefetch={false}
                tabIndex={-1}
                aria-hidden="true"
                onPointerEnter={(e) => e.pointerType === 'mouse' && onActive(slot)}
                // Touch has no hover: the first tap lights the part, the second opens it.
                onClick={(e) => {
                  if ((e.nativeEvent as PointerEvent).pointerType !== 'mouse' && active !== slot) {
                    e.preventDefault()
                    onActive(slot)
                  }
                }}
                className="absolute touch-manipulation pointer-coarse:after:absolute pointer-coarse:after:-inset-2"
                style={{ left: pct(s[0]), top: pct(s[1]), width: pct(s[2] - s[0]), height: pct(s[3] - s[1]) }}
              />
            )
          )
        })}
      </div>
      {line && lit.length > 0 && (
        <NextLink
          href={`/product/${line.slug}`}
          prefetch={false}
          tabIndex={-1}
          className="absolute bottom-3 left-3 flex max-w-[calc(100%-1.5rem)] items-center gap-1 rounded-lg bg-panel px-3 py-1.5 text-sm/5 font-medium text-fg shadow-card sm:bottom-4 sm:left-4 pointer-coarse:py-2.5 pointer-fine:pointer-events-none"
        >
          <span className="truncate">{line.name}</span>
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-subtle pointer-fine:hidden" />
        </NextLink>
      )}
    </div>
  )
}

const pct = (n: number) => `${(n * 100).toFixed(2)}%`
const area = (s: Spot) => (s[2] - s[0]) * (s[3] - s[1])

/** Backgrounds, not <img>: the browser skips the file for the theme or width that isn't showing. */
function Room({ scene, visible, onShown }: { scene: string; visible: boolean; onShown: () => void }) {
  return (['day', 'night'] as const).map((look) => (
    <div
      key={look}
      onTransitionEnd={onShown}
      style={{ '--sm': `url(${src(scene, look, true)})`, '--lg': `url(${src(scene, look, false)})` } as React.CSSProperties}
      className={cn(
        'absolute inset-0 bg-(image:--sm) bg-cover transition-opacity duration-300 ease-out motion-reduce:duration-1 sm:bg-(image:--lg)',
        look === 'day' ? 'dark:hidden' : 'hidden dark:block',
        !visible && 'opacity-0'
      )}
    />
  ))
}

/** Darkens the room except around the given spots. */
function Dim({ spots }: { spots: Spot[] }) {
  const id = useId()
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${W} ${H}`}
      className={cn('pointer-events-none absolute inset-0 size-full transition-opacity duration-200', spots.length === 0 && 'opacity-0')}
    >
      <defs>
        <filter id={`${id}b`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
        <mask id={`${id}m`}>
          <rect width={W} height={H} fill="white" />
          <g filter={`url(#${id}b)`}>
            {spots.map((s, i) => (
              <rect key={i} x={s[0] * W - 14} y={s[1] * H - 14} width={(s[2] - s[0]) * W + 28} height={(s[3] - s[1]) * H + 28} rx={26} fill="black" />
            ))}
          </g>
        </mask>
      </defs>
      <rect width={W} height={H} fill="oklch(0.16 0.05 275)" fillOpacity={0.58} mask={`url(#${id}m)`} />
    </svg>
  )
}
