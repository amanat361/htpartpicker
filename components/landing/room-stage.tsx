import { cn } from '@/lib/ui/cn'
import type { Starter, StagePhoto } from './data'

/**
 * A front wall drawn to scale: every part is placed in inches from the catalog's own measurements.
 * `--u` is one inch; the stage is SPAN inches wide, so the whole scene scales with its box.
 */
const SPAN = 206
const WALL = 90
const FLOOR = 13
const CONSOLE = { w: 74, h: 17 }

const u = (n: number) => `calc(var(--u) * ${Math.round(n * 100) / 100})`

/** Drawn width and height in inches, keeping the photo's own proportions. */
function sized(p: StagePhoto, by: 'w' | 'h'): { w: number; h: number } {
  if (by === 'h' && p.hIn) return { h: p.hIn, w: (p.hIn * p.w) / p.h }
  const w = p.wIn ?? 18
  return { w, h: (w * p.h) / p.w }
}

const move = 'transition-[left,bottom,width,height] duration-500 ease-out-quint motion-reduce:transition-none'

export function RoomStage({ starter, className }: { starter: Starter; className?: string }) {
  const { screen, photos } = starter
  const projector = starter.display === 'projector'
  const centerH = photos.center ? sized(photos.center, 'w').h : 0
  const barH = photos.soundbar ? sized(photos.soundbar, 'w').h : 0
  const top = FLOOR + CONSOLE.h
  const gap = projector ? 2.5 : 4
  // A photo of a soundbar set stands taller than the bar, so the screen clears it too.
  const screenBottom = Math.min(top + Math.max(centerH, barH, 5) + gap, WALL - 2.5 - screen.hIn)

  const front = photos.front && sized(photos.front, 'h')
  const stand = starter.frontOnStand ? 25 : 0
  const frontX = Math.max(screen.wIn, CONSOLE.w) / 2 + 5 + (front ? front.w / 2 : 0)
  const sub = photos.subwoofer && sized(photos.subwoofer, 'h')
  const subX = frontX + (front ? front.w / 2 : 0) + 3 + (sub ? sub.w / 2 : 0)

  return (
    <div data-theme="light" aria-hidden="true" className={cn('@container relative isolate overflow-hidden bg-[oklch(0.87_0.045_280)]', className)}>
      <div className="absolute inset-0" style={{ '--u': `calc(100cqw / ${SPAN})` } as React.CSSProperties}>
        {/* Wall, lit by the screen */}
        <div className="absolute inset-0 bg-[radial-gradient(60%_85%_at_50%_42%,oklch(0.95_0.035_300),oklch(0.86_0.055_280)_55%,oklch(0.76_0.075_277))]" />
        {/* Floor */}
        <div
          className="absolute inset-x-0 bottom-0 bg-[linear-gradient(to_bottom,oklch(0.7_0.055_60),oklch(0.79_0.05_65))]"
          style={{ height: u(FLOOR + 4) }}
        />
        <div className="absolute inset-x-0 bg-[oklch(0.95_0.015_285)]" style={{ bottom: u(FLOOR + 4), height: u(2.2) }} />

        {/* Screen */}
        <div
          className={cn('absolute z-10 -translate-x-1/2 overflow-hidden bg-[#0b0b12]', move)}
          style={{
            left: '50%',
            bottom: u(screenBottom),
            width: u(screen.wIn),
            height: u(screen.hIn),
            padding: u(projector ? 1.1 : 0.35),
            borderRadius: u(0.5),
            boxShadow: `0 0 ${u(16)} oklch(0.62 0.2 290 / 0.5), 0 ${u(1)} ${u(3)} oklch(0.2 0.06 280 / 0.45)`,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- local, already sized */}
          <img src="/landing/still.webp" alt="" width={1200} height={675} fetchPriority="high" className="size-full object-cover" />
        </div>

        {/* Media console */}
        <div className="absolute -translate-x-1/2" style={{ left: '50%', bottom: u(FLOOR), width: u(CONSOLE.w), height: u(CONSOLE.h) }}>
          <Shadow />
          <div
            className="absolute inset-x-0 top-0 bg-[linear-gradient(to_bottom,oklch(0.5_0.06_50),oklch(0.42_0.055_48))]"
            style={{ bottom: u(3), borderRadius: u(0.6), padding: u(1) }}
          >
            <div className="flex size-full" style={{ gap: u(1) }}>
              <div className="flex-1 bg-[oklch(0.47_0.06_50)]" />
              <div className="bg-[linear-gradient(to_bottom,oklch(0.66_0.06_60),oklch(0.78_0.06_65))]" style={{ width: u(26) }} />
              <div className="flex-1 bg-[oklch(0.47_0.06_50)]" />
            </div>
          </div>
          {[6, CONSOLE.w - 7.5].map((x) => (
            <div key={x} className="absolute bottom-0 bg-[oklch(0.3_0.03_50)]" style={{ left: u(x), width: u(1.5), height: u(3) }} />
          ))}
        </div>

        {photos.receiver && <Part p={photos.receiver} size={sized(photos.receiver, 'w')} x={0} y={FLOOR + 4} />}
        {photos.center && <Part p={photos.center} size={sized(photos.center, 'w')} x={0} y={top} />}
        {photos.soundbar && <Part p={photos.soundbar} size={sized(photos.soundbar, 'w')} x={0} y={top} />}
        {photos.front &&
          front &&
          [-1, 1].map((side) => (
            <div key={side}>
              {stand > 0 && <Stand x={side * frontX} w={front.w} h={stand} />}
              <Part p={photos.front!} size={front} x={side * frontX} y={FLOOR - (stand ? 0 : 1) + stand} flip={side === 1} shadow={!stand} />
            </div>
          ))}
        {photos.subwoofer && sub && <Part p={photos.subwoofer} size={sub} x={subX} y={FLOOR - 3} shadow />}
        {photos.subwoofer && sub && starter.subs > 1 && <Part p={photos.subwoofer} size={sub} x={-subX} y={FLOOR - 3} shadow />}

        {/* Dark theme: lights off, the screen (z-10) lights the room */}
        <div className="absolute inset-0 hidden bg-[radial-gradient(58%_90%_at_50%_45%,oklch(0.72_0.1_300),oklch(0.5_0.1_285)_50%,oklch(0.3_0.07_275))] mix-blend-multiply dark:block" />
      </div>
    </div>
  )
}

/** One product, standing on `y` with its middle at `x` (inches from the room's centre line). */
function Part({
  p,
  size,
  x,
  y,
  flip = false,
  shadow = false,
}: {
  p: StagePhoto
  size: { w: number; h: number }
  x: number
  y: number
  flip?: boolean
  shadow?: boolean
}) {
  return (
    <div
      className={cn('absolute -translate-x-1/2', 'mix-blend-multiply', move)}
      style={{ left: `calc(50% + var(--u) * ${x.toFixed(2)})`, bottom: u(y), width: u(size.w), height: u(size.h) }}
    >
      {shadow && <Shadow />}
      {/* eslint-disable-next-line @next/next/no-img-element -- local, already sized */}
      <img
        key={p.slug}
        src={`/landing/${p.slug}.webp`}
        alt=""
        width={p.w}
        height={p.h}
        className={cn('relative size-full animate-stage-in motion-reduce:animate-none', flip && '-scale-x-100')}
      />
    </div>
  )
}

function Shadow() {
  return <span className="absolute inset-x-[-4%] bg-[oklch(0.25_0.05_40/0.5)]" style={{ bottom: u(-0.8), height: u(2), filter: `blur(${u(0.9)})`, borderRadius: '50%' }} />
}

function Stand({ x, w, h }: { x: number; w: number; h: number }) {
  return (
    <div className={cn('absolute -translate-x-1/2', move)} style={{ left: `calc(50% + var(--u) * ${x.toFixed(2)})`, bottom: u(FLOOR), width: u(w), height: u(h) }}>
      <Shadow />
      <div className="absolute inset-x-[8%] top-0 bg-[oklch(0.24_0.02_270)]" style={{ height: u(0.7) }} />
      <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 bg-[oklch(0.28_0.02_270)]" style={{ width: u(1.8) }} />
      <div className="absolute inset-x-0 bottom-0 bg-[oklch(0.22_0.02_270)]" style={{ height: u(0.9) }} />
    </div>
  )
}
