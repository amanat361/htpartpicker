import { useId, type CSSProperties, type ReactNode } from 'react'
import { parseDrivers } from './drivers'
import { chassis, num, screenArea, speakerBox, spread, str, subCabinet, tvPanel } from './geometry'

/**
 * Parametric product art: a quiet line drawing of the product, drawn to its real proportions from
 * its own specs, for products without a photo. It sits on the same off-white image tile as the
 * photos, so a missing photo reads as a spec drawing, not a gap. Returns null when the category
 * has no drawing or the specs can't size one; callers fall back to the category icon.
 */

export type ArtPalette = {
  /** Outlines. */
  line: string
  /** Soft body fill (cabinets, chassis). */
  body: string
  /** Near black: screen borders, TV glass, driver cones. */
  dark: string
  /** A white projection surface. */
  surface: string
  /** Mid grey for grey and ALR materials, tweeter domes, ports. */
  mid: string
}

/** Tokens on the --image-tile surface, so the art follows the theme like the photo tiles do. */
export const TILE_PALETTE: ArtPalette = {
  line: 'color-mix(in oklab, var(--image-tile-icon) 70%, black)',
  body: 'color-mix(in oklab, var(--image-tile-icon) 13%, var(--image-tile))',
  dark: 'color-mix(in oklab, var(--image-tile-icon) 26%, black)',
  surface: 'color-mix(in oklab, var(--image-tile) 55%, white)',
  mid: 'color-mix(in oklab, var(--image-tile-icon) 45%, var(--image-tile))',
}

export type ArtDetail = 'low' | 'high'

type Box = { x: number; y: number; w: number; h: number }
type Drawing = { box: Box; body: ReactNode }
type Specs = Record<string, unknown>

/** Paint helpers bound to a palette and stroke settings. */
type Pen = {
  detail: ArtDetail
  gid: string
  pal: ArtPalette
  /**
   * Paint props: a fill (or 'none') and an optional outline of the given weight (1 = the base
   * hairline). Colors go through `style`, since presentation attributes can't take var().
   */
  p: (fill: string, weight?: number | null) => {
    style: CSSProperties
    strokeWidth?: number
    vectorEffect?: 'non-scaling-stroke'
  }
  /** `a` mixed into `b` by `pct` percent. */
  mix: (a: string, pct: number, b: string) => string
}

const HEX = /^#[0-9a-f]{6}$/i

/** color-mix for CSS colors; plain sRGB math for hex palettes (OG images: resvg has no color-mix). */
export function mixColor(a: string, pct: number, b: string): string {
  if (HEX.test(a) && HEX.test(b)) {
    const t = pct / 100
    const ch = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16)
    return `#${[0, 1, 2]
      .map((i) => Math.round(ch(a, i) * t + ch(b, i) * (1 - t)).toString(16).padStart(2, '0'))
      .join('')}`
  }
  return `color-mix(in oklab, ${a} ${pct}%, ${b})`
}

// ---------------------------------------------------------------------------
// Screens
// ---------------------------------------------------------------------------

function surfaceFill(pen: Pen, material: string | null): string {
  if (material === 'Grey') return pen.mix(pen.pal.mid, 55, pen.pal.surface)
  if (material === 'ALR' || material === 'CLR/UST ALR') return `url(#${pen.gid}-alr)`
  return pen.pal.surface
}

function SurfaceDefs({ pen }: { pen: Pen }) {
  return (
    <linearGradient id={`${pen.gid}-alr`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" style={{ stopColor: pen.mix(pen.pal.mid, 35, pen.pal.surface) }} />
      <stop offset="1" style={{ stopColor: pen.mix(pen.pal.mid, 70, pen.pal.surface) }} />
    </linearGradient>
  )
}

/** Fine horizontal ridges for lenticular (CLR) material, and a weave for acoustically transparent. */
function SurfaceTexture({ pen, w, h, material, at }: { pen: Pen; w: number; h: number; material: string | null; at: boolean }) {
  if (pen.detail === 'low') return null
  if (material === 'CLR/UST ALR') {
    const rows = spread(9, h * 0.1, h * 0.9)
    return (
      <g opacity={0.35}>
        {rows.map((y) => (
          <line key={y} x1={w * 0.03} x2={w * 0.97} y1={y} y2={y} {...pen.p('none', 0.6)} />
        ))}
      </g>
    )
  }
  if (at || material === 'Acoustically Transparent') {
    const step = w / 28
    const dots: ReactNode[] = []
    for (let y = step / 2; y < h; y += step * 1.6)
      for (let x = step / 2; x < w; x += step * 1.6) dots.push(<circle key={`${x}-${y}`} cx={x} cy={y} r={step * 0.14} {...pen.p(pen.pal.mid)} />)
    return <g opacity={0.6}>{dots}</g>
  }
  return null
}

function drawScreen(specs: Specs, pen: Pen): Drawing | null {
  const area = screenArea(specs)
  if (!area) return null
  const { w, h } = area
  const type = str(specs.type) ?? 'Fixed Frame'
  const material = str(specs.material)
  const surface = (
    <>
      <rect x={0} y={0} width={w} height={h} {...pen.p(surfaceFill(pen, material))} />
      <SurfaceTexture pen={pen} w={w} h={h} material={material} at={specs.acousticallyTransparent === true} />
    </>
  )
  const defs = (
    <defs>
      <SurfaceDefs pen={pen} />
    </defs>
  )

  if (type === 'Motorized' || type === 'Manual Pull-down') {
    // Case on top, a black drop above the image, thin black side borders and a weighted hem.
    const side = w * 0.022
    const drop = h * 0.14
    const caseH = Math.max(w * 0.042, 2.6)
    const over = w * 0.035
    const hem = side * 1.4
    const top = -drop - caseH
    return {
      box: { x: -side - over, y: top, w: w + 2 * (side + over), h: h + hem - top + (type === 'Manual Pull-down' ? h * 0.06 : 0) },
      body: (
        <>
          {defs}
          <rect x={-side} y={-drop} width={w + 2 * side} height={h + drop + hem} {...pen.p(pen.pal.dark)} />
          {surface}
          <rect x={-side} y={-drop} width={w + 2 * side} height={h + drop + hem} {...pen.p('none', 1)} />
          <rect x={-side - over} y={top} width={w + 2 * (side + over)} height={caseH} rx={caseH * 0.45} {...pen.p(pen.pal.body, 1)} />
          {pen.detail === 'high' && (
            <>
              <line x1={-side - over + caseH * 0.9} x2={-side - over + caseH * 0.9} y1={top} y2={top + caseH} {...pen.p('none', 0.7)} />
              <line x1={w + side + over - caseH * 0.9} x2={w + side + over - caseH * 0.9} y1={top} y2={top + caseH} {...pen.p('none', 0.7)} />
            </>
          )}
          {type === 'Manual Pull-down' && (
            <path d={`M ${w / 2 - w * 0.04} ${h + hem} a ${w * 0.04} ${h * 0.06} 0 0 0 ${w * 0.08} 0`} {...pen.p('none', 1)} />
          )}
        </>
      ),
    }
  }

  if (type === 'Floor Rising') {
    // A low case on the floor; the screen rises out of it on a black top bar and side borders.
    const side = w * 0.018
    const topBar = h * 0.05
    const gap = h * 0.08
    const caseH = Math.max(w * 0.06, 3.2)
    const over = w * 0.04
    return {
      box: { x: -side - over, y: -topBar, w: w + 2 * (side + over), h: topBar + h + gap + caseH },
      body: (
        <>
          {defs}
          <rect x={-side} y={-topBar} width={w + 2 * side} height={topBar + h + gap} {...pen.p(pen.pal.dark)} />
          {surface}
          <rect x={-side} y={-topBar} width={w + 2 * side} height={topBar + h + gap} {...pen.p('none', 1)} />
          <rect x={-side - over} y={h + gap} width={w + 2 * (side + over)} height={caseH} rx={caseH * 0.22} {...pen.p(pen.pal.body, 1)} />
          {pen.detail === 'high' && (
            <line x1={-side - over + caseH * 0.5} x2={w + side + over - caseH * 0.5} y1={h + gap + caseH * 0.32} y2={h + gap + caseH * 0.32} {...pen.p('none', 0.6)} />
          )}
        </>
      ),
    }
  }

  if (type === 'Portable') {
    const side = w * 0.02
    const legs = h * 0.32
    return {
      box: { x: -side - w * 0.12, y: -side, w: w + 2 * side + w * 0.24, h: h + 2 * side + legs },
      body: (
        <>
          {defs}
          <rect x={-side} y={-side} width={w + 2 * side} height={h + 2 * side} {...pen.p(pen.pal.dark, 1)} />
          {surface}
          <path
            d={`M ${w / 2} ${h + side} V ${h + side + legs * 0.55} M ${w / 2} ${h + side + legs * 0.55} L ${w * 0.32} ${h + side + legs} M ${w / 2} ${h + side + legs * 0.55} L ${w * 0.68} ${h + side + legs}`}
            fill="none"
            strokeLinecap="round"
            {...pen.p('none', 1.2)}
          />
        </>
      ),
    }
  }

  // Fixed frame: a black velvet border around the image, about 3 in on a 100 in screen.
  const border = Math.max(w * 0.032, 2.4)
  return {
    box: { x: -border, y: -border, w: w + 2 * border, h: h + 2 * border },
    body: (
      <>
        {defs}
        <rect x={-border} y={-border} width={w + 2 * border} height={h + 2 * border} rx={border * 0.15} {...pen.p(pen.pal.dark, 1)} />
        {surface}
      </>
    ),
  }
}

// ---------------------------------------------------------------------------
// TVs
// ---------------------------------------------------------------------------

function drawTv(specs: Specs, pen: Pen): Drawing | null {
  const panel = tvPanel(specs)
  if (!panel) return null
  const { w, h } = panel
  const bezel = Math.max(w * 0.007, 0.35)
  const foot = h * 0.055
  const feet = [w * 0.13, w * 0.87]
  return {
    box: { x: 0, y: 0, w, h: h + foot },
    body: (
      <>
        <defs>
          <linearGradient id={`${pen.gid}-glass`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: pen.mix(pen.pal.dark, 78, pen.pal.mid) }} />
            <stop offset="0.55" style={{ stopColor: pen.pal.dark }} />
            <stop offset="1" style={{ stopColor: pen.mix(pen.pal.dark, 92, pen.pal.mid) }} />
          </linearGradient>
        </defs>
        {feet.map((x) => (
          <path key={x} d={`M ${x - w * 0.035} ${h + foot} L ${x} ${h - bezel} L ${x + w * 0.035} ${h + foot}`} fill="none" strokeLinecap="round" strokeLinejoin="round" {...pen.p('none', 1.2)} />
        ))}
        <rect x={0} y={0} width={w} height={h} rx={bezel * 1.2} {...pen.p(pen.pal.dark, 1)} />
        <rect x={bezel} y={bezel} width={w - 2 * bezel} height={h - 2 * bezel} {...pen.p(`url(#${pen.gid}-glass)`)} />
      </>
    ),
  }
}

// ---------------------------------------------------------------------------
// Drivers, subwoofers and speakers
// ---------------------------------------------------------------------------

/** A cone driver: surround ring, dark cone, dust cap. `d` is the nominal diameter. */
function Woofer({ cx, cy, d, pen }: { cx: number; cy: number; d: number; pen: Pen }) {
  const r = d / 2
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} {...pen.p(pen.pal.body, 1)} />
      <circle cx={cx} cy={cy} r={r * 0.8} {...pen.p(pen.pal.dark)} />
      {pen.detail === 'high' && <circle cx={cx} cy={cy} r={r * 0.27} {...pen.p(pen.mix(pen.pal.dark, 80, pen.pal.mid))} />}
    </g>
  )
}

/** A dome tweeter on a faceplate about 3.5x the dome. */
function Tweeter({ cx, cy, d, pen }: { cx: number; cy: number; d: number; pen: Pen }) {
  const plate = (d * 3.1) / 2
  return (
    <g>
      <circle cx={cx} cy={cy} r={plate} {...pen.p(pen.pal.body, 1)} />
      <circle cx={cx} cy={cy} r={d / 2} {...pen.p(pen.pal.mid)}  />
    </g>
  )
}

function drawSub(specs: Specs, pen: Pen): Drawing | null {
  const cab = subCabinet(specs)
  if (!cab) return null
  const { w, h, count } = cab
  const ported = str(specs.enclosure) === 'Ported'
  const d = Math.min(cab.driver, w * 0.84, (h * (ported ? 0.74 : 0.9)) / count)
  const feetH = h * 0.025
  const top = ported ? h * 0.06 : (h - d * count - (count - 1) * d * 0.08) / 2
  const centers = Array.from({ length: count }, (_, i) => top + d / 2 + i * d * 1.08)
  const portY = (centers.at(-1)! + d / 2 + h) / 2
  const portR = Math.min(d * 0.11, (h - (centers.at(-1)! + d / 2)) * 0.36)
  return {
    box: { x: 0, y: 0, w, h: h + feetH },
    body: (
      <>
        <rect x={w * 0.06} y={h} width={w * 0.1} height={feetH} {...pen.p(pen.pal.line)} />
        <rect x={w * 0.84} y={h} width={w * 0.1} height={feetH} {...pen.p(pen.pal.line)} />
        <rect x={0} y={0} width={w} height={h} rx={w * 0.025} {...pen.p(pen.pal.body, 1)} />
        {centers.map((cy) => (
          <Woofer key={cy} cx={w / 2} cy={cy} d={d} pen={pen} />
        ))}
        {ported &&
          portR > 0 &&
          [w * 0.34, w * 0.66].map((cx) => <circle key={cx} cx={cx} cy={portY} r={portR} {...pen.p(pen.pal.dark, 1)} />)}
      </>
    ),
  }
}

function drawSpeaker(specs: Specs, pen: Pen): Drawing | null {
  const { w, h, role } = speakerBox(specs)
  const drv = parseDrivers(specs.drivers)
  const tweeter = Math.min(drv.tweeter ?? 1, 1.2)
  const woofers = drv.woofers.length > 0 ? drv.woofers : drv.mids.length > 0 ? [] : [role === 'tower' ? 6.5 : 5.25]
  const mids = drv.coaxial && drv.mids.length === 0 && woofers.length > 0 ? [woofers.shift()!] : drv.mids
  const cabinet = (
    <rect x={0} y={0} width={w} height={h} rx={Math.min(w, h) * 0.04} {...pen.p(pen.pal.body, 1)} />
  )

  if (role === 'in-ceiling') {
    const r = w / 2
    return {
      box: { x: 0, y: 0, w, h: w },
      body: (
        <>
          <circle cx={r} cy={r} r={r} {...pen.p(pen.pal.body, 1)} />
          <circle cx={r} cy={r} r={r * 0.86} {...pen.p(pen.pal.surface, 0.8)} />
          {pen.detail === 'high' && (
            <g opacity={0.4}>
              <Woofer cx={r} cy={r} d={Math.min(woofers[0] ?? 6.5, w * 0.7)} pen={pen} />
              <Tweeter cx={r} cy={r} d={tweeter} pen={pen} />
            </g>
          )}
        </>
      ),
    }
  }

  if (role === 'in-wall') {
    const bezel = w * 0.07
    return {
      box: { x: 0, y: 0, w, h },
      body: (
        <>
          <rect x={0} y={0} width={w} height={h} rx={w * 0.03} {...pen.p(pen.pal.body, 1)} />
          <rect x={bezel} y={bezel} width={w - 2 * bezel} height={h - 2 * bezel} {...pen.p(pen.pal.surface, 0.8)} />
          {pen.detail === 'high' && (
            <g opacity={0.5}>{column(w / 2, bezel * 1.6, h - bezel * 1.6, w * 0.74, [...mids, ...woofers], tweeter, drv.coaxial, pen)}</g>
          )}
        </>
      ),
    }
  }

  if (role === 'atmos-module') {
    // The sloped top that fires at the ceiling, seen from slightly above: the driver lies in it.
    const band = h * 0.42
    const d = Math.min(woofers[0] ?? mids[0] ?? 5.25, w * 0.78)
    return {
      box: { x: 0, y: 0, w, h },
      body: (
        <>
          {cabinet}
          <path d={`M 0 ${band} L ${w} ${band}`} {...pen.p('none', 1)} />
          <rect x={0} y={0} width={w} height={band} rx={Math.min(w, h) * 0.04} {...pen.p(pen.mix(pen.pal.body, 55, pen.pal.surface), 1)} />
          <ellipse cx={w / 2} cy={band / 2} rx={d / 2} ry={band * 0.34} {...pen.p(pen.pal.dark, 1)} />
        </>
      ),
    }
  }

  if (role === 'satellite-pack') {
    // Two satellites and the bundled sub, side by side, bottoms aligned.
    const gap = w * 0.35
    const sub = h * 0.9
    const total = w * 2 + gap * 2 + sub
    const sat = (x: number) => (
      <g key={x}>
        <rect x={x} y={0} width={w} height={h} rx={w * 0.06} {...pen.p(pen.pal.body, 1)} />
        <Tweeter cx={x + w / 2} cy={h * 0.22} d={Math.min(tweeter, 0.9)} pen={pen} />
        <Woofer cx={x + w / 2} cy={h * 0.62} d={Math.min(woofers[0] ?? 5, w * 0.8)} pen={pen} />
      </g>
    )
    return {
      box: { x: 0, y: 0, w: total, h },
      body: (
        <>
          {sat(0)}
          {sat(w + gap)}
          <rect x={total - sub} y={0} width={sub} height={h} rx={w * 0.06} {...pen.p(pen.pal.body, 1)} />
          <Woofer cx={total - sub / 2} cy={h / 2} d={sub * 0.72} pen={pen} />
        </>
      ),
    }
  }

  if (role === 'center') {
    // Tweeter (and any midrange) in the middle, woofers split either side.
    const left = woofers.filter((_, i) => i % 2 === 0)
    const right = woofers.filter((_, i) => i % 2 === 1)
    const side = Math.max(left.length, right.length)
    const midCol = mids.length > 0 ? Math.max(...mids) : tweeter * 3.1
    const maxD = Math.min(h * 0.78, side > 0 ? (w - midCol - w * 0.08) / (2 * side) / 1.08 : h * 0.78)
    const cy = h / 2
    const slot = (n: number, i: number, dir: 1 | -1) => w / 2 + dir * (midCol / 2 + w * 0.03 + maxD * 1.08 * (i + 0.5))
    return {
      box: { x: 0, y: 0, w, h },
      body: (
        <>
          {cabinet}
          {left.map((d, i) => <Woofer key={`l${i}`} cx={slot(left.length, i, -1)} cy={cy} d={Math.min(d, maxD)} pen={pen} />)}
          {right.map((d, i) => <Woofer key={`r${i}`} cx={slot(right.length, i, 1)} cy={cy} d={Math.min(d, maxD)} pen={pen} />)}
          {column(w / 2, h * 0.1, h * 0.9, Math.min(midCol, h * 0.8), mids, tweeter, drv.coaxial, pen)}
        </>
      ),
    }
  }

  // Tower, bookshelf, surround, height: one vertical column, tweeter on top.
  const plinth = role === 'tower' ? h * 0.022 : 0
  return {
    box: { x: role === 'tower' ? -w * 0.06 : 0, y: 0, w: role === 'tower' ? w * 1.12 : w, h: h + plinth },
    body: (
      <>
        {role === 'tower' && <rect x={-w * 0.06} y={h} width={w * 1.12} height={plinth} rx={plinth * 0.3} {...pen.p(pen.pal.line)} />}
        {cabinet}
        {column(w / 2, w * 0.1, role === 'tower' ? h * 0.72 : h - w * 0.1, w * 0.8, [...mids, ...woofers], tweeter, drv.coaxial, pen)}
      </>
    ),
  }
}

/**
 * Drivers stacked in one column between y0 and y1, tweeter first (inside the first driver when
 * coaxial). Shrinks every driver evenly when the stack is taller than the space.
 */
function column(cx: number, y0: number, y1: number, maxW: number, drivers: number[], tweeter: number, coaxial: boolean, pen: Pen): ReactNode {
  const list = drivers.slice(0, 6)
  const tweeterD = coaxial && list.length > 0 ? 0 : tweeter * 3.1
  const sizes = list.map((d) => Math.min(d, maxW))
  const gap = Math.max(...sizes, tweeterD, 1) * 0.12
  const need = tweeterD + sizes.reduce((a, b) => a + b, 0) + gap * list.length
  const k = Math.min(1, (y1 - y0) / need)
  const nodes: ReactNode[] = []
  let y = y0
  if (tweeterD > 0) {
    nodes.push(<Tweeter key="t" cx={cx} cy={y + (tweeterD * k) / 2} d={tweeter * k} pen={pen} />)
    y += tweeterD * k + gap * k
  }
  sizes.forEach((d, i) => {
    const dd = d * k
    nodes.push(<Woofer key={i} cx={cx} cy={y + dd / 2} d={dd} pen={pen} />)
    if (i === 0 && coaxial) nodes.push(<circle key="cx" cx={cx} cy={y + dd / 2} r={(tweeter * k) / 2} {...pen.p(pen.pal.mid, 0.8)} />)
    y += dd + gap * k
  })
  return <>{nodes}</>
}

// ---------------------------------------------------------------------------
// Electronics: amplifiers, receivers, projectors, soundbars, sources
// ---------------------------------------------------------------------------

function RackFoot({ x, y, w, h, pen }: { x: number; y: number; w: number; h: number; pen: Pen }) {
  return <rect x={x} y={y} width={w} height={h} rx={h * 0.3} {...pen.p(pen.pal.line)} />
}

function drawAmp(specs: Specs, pen: Pen): Drawing | null {
  const channels = Math.round(num(specs.channels) ?? 2)
  const { w, h } = chassis(specs, channels >= 5 ? 7 : 5.5)
  const foot = h * 0.06
  const ear = w * 0.045
  const leds = spread(Math.min(channels, 16), w * 0.42, w * 0.82)
  return {
    box: { x: 0, y: 0, w, h: h + foot },
    body: (
      <>
        <RackFoot x={w * 0.1} y={h} w={w * 0.07} h={foot} pen={pen} />
        <RackFoot x={w * 0.83} y={h} w={w * 0.07} h={foot} pen={pen} />
        <rect x={0} y={0} width={w} height={h} rx={h * 0.05} {...pen.p(pen.pal.body, 1)} />
        {/* Rack handles */}
        {[ear * 0.5, w - ear * 1.5].map((x) => (
          <rect key={x} x={x} y={h * 0.16} width={ear} height={h * 0.68} rx={ear * 0.5} {...pen.p('none', 1)} />
        ))}
        <circle cx={w * 0.2} cy={h * 0.5} r={h * 0.075} {...pen.p('none', 1)} />
        {pen.detail === 'high' ? (
          leds.map((x) => <circle key={x} cx={x} cy={h * 0.5} r={h * 0.022} {...pen.p(pen.pal.mid)} />)
        ) : (
          <line x1={w * 0.42} x2={w * 0.82} y1={h * 0.5} y2={h * 0.5} {...pen.p('none', 1)} />
        )}
        {pen.detail === 'high' && <line x1={ear * 2} x2={w - ear * 2} y1={h * 0.16} y2={h * 0.16} {...pen.p('none', 0.6)} />}
      </>
    ),
  }
}

function drawReceiver(specs: Specs, pen: Pen): Drawing | null {
  const { w, h } = chassis(specs, 6.6)
  const foot = h * 0.06
  return {
    box: { x: 0, y: 0, w, h: h + foot },
    body: (
      <>
        <RackFoot x={w * 0.08} y={h} w={w * 0.08} h={foot} pen={pen} />
        <RackFoot x={w * 0.84} y={h} w={w * 0.08} h={foot} pen={pen} />
        <rect x={0} y={0} width={w} height={h} rx={h * 0.06} {...pen.p(pen.pal.body, 1)} />
        <rect x={w * 0.3} y={h * 0.24} width={w * 0.38} height={h * 0.24} rx={h * 0.03} {...pen.p(pen.pal.dark)} />
        <circle cx={w * 0.84} cy={h * 0.48} r={h * 0.22} {...pen.p('none', 1.2)} />
        <circle cx={w * 0.15} cy={h * 0.48} r={h * 0.13} {...pen.p('none', 1)} />
        {pen.detail === 'high' &&
          spread(7, w * 0.32, w * 0.66).map((x) => <circle key={x} cx={x} cy={h * 0.68} r={h * 0.025} {...pen.p(pen.pal.mid)} />)}
      </>
    ),
  }
}

function drawProjector(specs: Specs, pen: Pen): Drawing | null {
  if (specs.ust === true) {
    // Ultra short throw: a low, wide console with the mirror window along its top.
    const w = 21
    const h = 5.2
    return {
      box: { x: 0, y: 0, w, h },
      body: (
        <>
          <rect x={0} y={0} width={w} height={h} rx={h * 0.22} {...pen.p(pen.pal.body, 1)} />
          <rect x={w * 0.2} y={h * 0.12} width={w * 0.6} height={h * 0.2} rx={h * 0.08} {...pen.p(pen.pal.dark)} />
          {pen.detail === 'high' &&
            spread(5, h * 0.48, h * 0.84).map((y) => <line key={y} x1={w * 0.06} x2={w * 0.94} y1={y} y2={y} {...pen.p('none', 0.5)} />)}
        </>
      ),
    }
  }
  const w = 17
  const h = 6.6
  const foot = h * 0.05
  const lensR = h * 0.3
  const lensX = w * 0.26
  return {
    box: { x: 0, y: 0, w, h: h + foot },
    body: (
      <>
        <RackFoot x={w * 0.1} y={h} w={w * 0.08} h={foot} pen={pen} />
        <RackFoot x={w * 0.82} y={h} w={w * 0.08} h={foot} pen={pen} />
        <rect x={0} y={0} width={w} height={h} rx={h * 0.16} {...pen.p(pen.pal.body, 1)} />
        <circle cx={lensX} cy={h * 0.5} r={lensR} {...pen.p(pen.pal.surface, 1)} />
        <circle cx={lensX} cy={h * 0.5} r={lensR * 0.74} {...pen.p(pen.pal.dark)} />
        {pen.detail === 'high' && <circle cx={lensX - lensR * 0.2} cy={h * 0.5 - lensR * 0.2} r={lensR * 0.16} {...pen.p(pen.pal.mid)} opacity={0.7} />}
        {pen.detail === 'high' &&
          spread(9, w * 0.58, w * 0.9).map((x) => <line key={x} x1={x} x2={x} y1={h * 0.3} y2={h * 0.7} {...pen.p('none', 0.6)} />)}
      </>
    ),
  }
}

function drawSoundbar(specs: Specs, pen: Pen): Drawing | null {
  const w = num(specs.widthIn) ?? 40
  const h = Math.min(3, w * 0.075)
  return {
    box: { x: 0, y: 0, w, h },
    body: (
      <>
        <rect x={0} y={0} width={w} height={h} rx={h * 0.42} {...pen.p(pen.pal.dark, 1)} />
        {pen.detail === 'high' && <line x1={h * 0.6} x2={w - h * 0.6} y1={h * 0.22} y2={h * 0.22} {...pen.p('none', 0.5)} />}
        <circle cx={w / 2} cy={h * 0.62} r={h * 0.07} {...pen.p(pen.pal.mid)} />
      </>
    ),
  }
}

function drawSource(specs: Specs, pen: Pen): Drawing | null {
  const kind = str(specs.kind)
  if (kind === 'Disc Player') {
    const w = 17
    const h = 2.8
    return {
      box: { x: 0, y: 0, w, h: h + h * 0.08 },
      body: (
        <>
          <RackFoot x={w * 0.08} y={h} w={w * 0.07} h={h * 0.08} pen={pen} />
          <RackFoot x={w * 0.85} y={h} w={w * 0.07} h={h * 0.08} pen={pen} />
          <rect x={0} y={0} width={w} height={h} rx={h * 0.12} {...pen.p(pen.pal.body, 1)} />
          <rect x={w * 0.07} y={h * 0.34} width={w * 0.42} height={h * 0.16} rx={h * 0.06} {...pen.p(pen.pal.dark)} />
          <rect x={w * 0.6} y={h * 0.3} width={w * 0.2} height={h * 0.3} rx={h * 0.05} {...pen.p(pen.pal.dark)} opacity={0.75} />
          <circle cx={w * 0.89} cy={h * 0.46} r={h * 0.09} {...pen.p('none', 1)} />
        </>
      ),
    }
  }
  if (kind === 'Console') {
    const w = 6.5
    const h = 15
    return {
      box: { x: 0, y: 0, w, h },
      body: (
        <>
          <rect x={0} y={0} width={w} height={h} rx={w * 0.12} {...pen.p(pen.pal.body, 1)} />
          <line x1={w * 0.5} x2={w * 0.5} y1={h * 0.06} y2={h * 0.94} {...pen.p('none', 0.8)} />
        </>
      ),
    }
  }
  // Streamer: a small puck with a status light.
  const w = 6
  const h = 1.6
  return {
    box: { x: 0, y: 0, w, h },
    body: (
      <>
        <rect x={0} y={0} width={w} height={h} rx={h * 0.32} {...pen.p(pen.pal.dark, 1)} />
        <circle cx={w * 0.85} cy={h * 0.5} r={h * 0.07} {...pen.p(pen.pal.mid)} />
      </>
    ),
  }
}

const DRAW: Record<string, (specs: Specs, pen: Pen) => Drawing | null> = {
  screen: drawScreen,
  tv: drawTv,
  subwoofer: drawSub,
  speaker: drawSpeaker,
  amplifier: drawAmp,
  receiver: drawReceiver,
  projector: drawProjector,
  soundbar: drawSoundbar,
  source: drawSource,
}

/** Whether a drawing exists for this product, so callers can choose art over the category icon. */
export function hasProductArt(category: string, specs: unknown): boolean {
  if (!specs || typeof specs !== 'object' || !(category in DRAW)) return false
  const s = specs as Specs
  if (category === 'screen') return screenArea(s) !== null
  if (category === 'tv') return tvPanel(s) !== null
  if (category === 'subwoofer') return subCabinet(s) !== null
  return true
}

export type ProductArtProps = {
  category: string
  specs: unknown
  detail?: ArtDetail
  palette?: ArtPalette
  /**
   * A fixed box in px to fit the drawing into (OG images). The svg then gets a pixel size and its
   * strokes are sized in drawing units, for renderers without non-scaling strokes; otherwise the
   * svg fills its container and strokes stay a constant hairline.
   */
  renderBox?: { w: number; h: number }
  /** Accessible name; omit when the tile is decorative. */
  title?: string
  className?: string
  style?: CSSProperties
}

/** The art as a component (unique gradient ids per instance). */
export function ProductArt(props: ProductArtProps) {
  const id = useId()
  return drawProductArt({ ...props, idPrefix: `art${id.replace(/[^a-zA-Z0-9]/g, '')}` })
}

/** The art without hooks: for next/og (serialize with svgString) and anything outside React render. */
export function drawProductArt({
  category,
  specs,
  detail = 'high',
  palette = TILE_PALETTE,
  renderBox,
  title,
  className,
  style,
  idPrefix,
}: ProductArtProps & { idPrefix: string }): ReactNode {
  const gid = idPrefix
  if (!hasProductArt(category, specs)) return null
  const base = detail === 'low' ? 1 : 1.25

  // The drawing's box is only known after drawing, so with a fixed render size the strokes are
  // sized in a second pass, once a px is known in drawing units.
  let unit = 1
  const pen: Pen = {
    detail,
    gid,
    pal: palette,
    mix: mixColor,
    p: (color, weight) => {
      const style: CSSProperties = { fill: color }
      if (weight == null) return { style }
      style.stroke = palette.line
      return renderBox
        ? { style, strokeWidth: r(base * weight * unit) }
        : { style, strokeWidth: base * weight, vectorEffect: 'non-scaling-stroke' }
    },
  }
  const probe = DRAW[category]!(specs as Specs, pen)
  if (!probe) return null
  const margin = Math.max(probe.box.w, probe.box.h) * 0.03
  const vb = { x: probe.box.x - margin, y: probe.box.y - margin, w: probe.box.w + 2 * margin, h: probe.box.h + 2 * margin }
  let drawing = probe
  let px: { w: number; h: number } | null = null
  if (renderBox) {
    const k = Math.min(renderBox.w / vb.w, renderBox.h / vb.h)
    px = { w: Math.round(vb.w * k), h: Math.round(vb.h * k) }
    unit = 1 / k
    drawing = DRAW[category]!(specs as Specs, pen)!
  }

  return (
    <svg
      viewBox={`${r(vb.x)} ${r(vb.y)} ${r(vb.w)} ${r(vb.h)}`}
      preserveAspectRatio="xMidYMid meet"
      xmlns="http://www.w3.org/2000/svg"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      className={className}
      style={style}
      width={px?.w}
      height={px?.h}
    >
      {title && <title>{title}</title>}
      {drawing.body}
    </svg>
  )
}

function r(n: number): number {
  return Math.round(n * 1000) / 1000
}
