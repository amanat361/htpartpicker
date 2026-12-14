import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib/ui/cn'

/**
 * Inline SVG diagrams for the guides. Drawn with theme tokens (fill-*, stroke-*) so they hold
 * up in dark and light. Angles follow Dolby's published speaker placement guidance; screen
 * angles follow SMPTE EG-18 and THX.
 */

function Figure({ label, caption, children, className }: { label: string; caption?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <figure className={cn('my-8 rounded-xl border border-border bg-panel p-4 shadow-card sm:p-6', className)}>
      <div role="img" aria-label={label}>
        {children}
      </div>
      {caption && <figcaption className="mt-4 text-[13px]/5 text-pretty text-fg-subtle">{caption}</figcaption>}
    </figure>
  )
}

const rad = (deg: number) => (deg * Math.PI) / 180
const r1 = (n: number) => Math.round(n * 10) / 10

/** Point at `deg` degrees clockwise from straight ahead (up), radius r, around (cx, cy). */
function polar(cx: number, cy: number, r: number, deg: number) {
  return { x: r1(cx + r * Math.sin(rad(deg))), y: r1(cy - r * Math.cos(rad(deg))) }
}

/** Filled wedge from a1 to a2 (a1 < a2), clockwise. */
function wedge(cx: number, cy: number, r: number, a1: number, a2: number) {
  const p1 = polar(cx, cy, r, a1)
  const p2 = polar(cx, cy, r, a2)
  const large = a2 - a1 > 180 ? 1 : 0
  return `M ${cx} ${cy} L ${p1.x} ${p1.y} A ${r} ${r} 0 ${large} 1 ${p2.x} ${p2.y} Z`
}

const LABEL = 'fill-fg-muted text-[13px] font-medium'
const SUBLABEL = 'fill-fg-subtle text-[12px] tabular-nums'

function Head({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={11} className="fill-raised stroke-fg-muted" strokeWidth={1.5} />
      <path d={`M ${x - 5} ${y - 9} L ${x} ${y - 15} L ${x + 5} ${y - 9}`} className="fill-fg-muted" />
    </g>
  )
}

function SpeakerMark({ x, y, deg, accent }: { x: number; y: number; deg: number; accent?: boolean }) {
  return (
    <rect
      x={x - 8}
      y={y - 6}
      width={16}
      height={12}
      rx={2.5}
      transform={`rotate(${deg} ${x} ${y})`}
      className={accent ? 'fill-accent' : 'fill-fg-muted'}
    />
  )
}

/** Top view of a 7.1 bed layout with Dolby's angle ranges for each position. */
export function SpeakerAngles() {
  const cx = 210
  const cy = 200
  const r = 132
  const zones: { a1: number; a2: number; label: string; range: string; lx: number; ly: number; anchor: 'start' | 'end' | 'middle' }[] = [
    { a1: 22, a2: 30, label: 'Front right', range: '22 to 30°', lx: 300, ly: 38, anchor: 'start' },
    { a1: -30, a2: -22, label: 'Front left', range: '22 to 30°', lx: 120, ly: 38, anchor: 'end' },
    { a1: 90, a2: 110, label: 'Side', range: '90 to 110°', lx: 356, ly: 230, anchor: 'start' },
    { a1: -110, a2: -90, label: 'Side', range: '90 to 110°', lx: 64, ly: 230, anchor: 'end' },
    { a1: 135, a2: 150, label: 'Rear', range: '135 to 150°', lx: 300, ly: 352, anchor: 'start' },
    { a1: -150, a2: -135, label: 'Rear', range: '135 to 150°', lx: 120, ly: 352, anchor: 'end' },
  ]
  return (
    <Figure
      label="Top view of a 7.1 speaker layout. Center at 0 degrees, fronts at 22 to 30 degrees, side surrounds at 90 to 110 degrees and rear surrounds at 135 to 150 degrees either side of the listener."
      caption="Angles from the main seat, 0° is the center of the screen. Heights are not shown; they line up with the front left and right."
    >
      <svg viewBox="0 0 420 390" className="mx-auto block h-auto w-full max-w-[460px]">
        {/* Screen */}
        <rect x={130} y={14} width={160} height={6} rx={2} className="fill-fg-subtle" />
        <circle cx={cx} cy={cy} r={r} className="fill-none stroke-border-strong" strokeDasharray="3 5" />
        {zones.map((z) => (
          <path key={`${z.a1}`} d={wedge(cx, cy, r, z.a1, z.a2)} className="fill-accent-soft stroke-accent" strokeWidth={1} />
        ))}
        {/* Center axis */}
        <line x1={cx} y1={cy} x2={cx} y2={cy - r} className="stroke-accent" strokeWidth={1.5} />
        <SpeakerMark x={cx} y={cy - r} deg={0} accent />
        <text x={cx} y={cy - r - 14} textAnchor="middle" className={LABEL}>
          Center 0°
        </text>
        {zones.map((z) => {
          const mid = (z.a1 + z.a2) / 2
          const p = polar(cx, cy, r, mid)
          return <SpeakerMark key={`s${z.a1}`} x={p.x} y={p.y} deg={mid} accent />
        })}
        {zones.map((z) => (
          <text key={`t${z.a1}`} x={z.lx} y={z.ly} textAnchor={z.anchor}>
            <tspan className={LABEL}>{z.label}</tspan>
            <tspan x={z.lx} dy={16} className={SUBLABEL}>
              {z.range}
            </tspan>
          </text>
        ))}
        <Head x={cx} y={cy} />
      </svg>
    </Figure>
  )
}

/** Side view of the overhead positions with Dolby's elevation ranges. */
export function HeightAngles() {
  const cx = 210
  const cy = 232
  const r = 168
  // Elevation measured from the front horizon (left) over the top to the rear horizon (right).
  const pt = (elev: number, rr = r) => ({ x: r1(cx - rr * Math.cos(rad(elev))), y: r1(cy - rr * Math.sin(rad(elev))) })
  const arc = (e1: number, e2: number) => {
    const p1 = pt(e1)
    const p2 = pt(e2)
    return `M ${cx} ${cy} L ${p1.x} ${p1.y} A ${r} ${r} 0 0 1 ${p2.x} ${p2.y} Z`
  }
  const zones = [
    { e1: 30, e2: 55, label: 'Top front', range: '30 to 55°', at: 42.5 },
    { e1: 65, e2: 100, label: 'Top middle', range: '65 to 100°', at: 82.5 },
    { e1: 125, e2: 150, label: 'Top rear', range: '125 to 150°', at: 137.5 },
  ]
  return (
    <Figure
      label="Side view of the listener with overhead speaker positions. Top front at 30 to 55 degrees elevation, top middle at 65 to 100 degrees, top rear at 125 to 150 degrees."
      caption="Elevation from the main seat: 0° is straight ahead at ear level, 90° is directly overhead. A .2 layout uses top middle; a .4 layout uses top front and top rear."
    >
      <svg viewBox="0 0 420 270" className="mx-auto block h-auto w-full max-w-[460px]">
        {/* Screen on the front wall, floor line */}
        <rect x={14} y={150} width={6} height={92} rx={2} className="fill-fg-subtle" />
        <line x1={14} y1={250} x2={406} y2={250} className="stroke-border-strong" strokeWidth={1} />
        <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} className="fill-none stroke-border-strong" strokeDasharray="3 5" />
        <line x1={cx} y1={cy} x2={cx - r} y2={cy} className="stroke-border-strong" strokeDasharray="3 5" />
        {zones.map((z) => (
          <path key={z.label} d={arc(z.e1, z.e2)} className="fill-accent-soft stroke-accent" strokeWidth={1} />
        ))}
        {zones.map((z) => {
          const p = pt(z.at)
          return <SpeakerMark key={`m${z.label}`} x={p.x} y={p.y} deg={-(90 - z.at)} accent />
        })}
        {zones.map((z) => {
          const p = pt(z.at, r + 22)
          const anchor = z.at < 70 ? 'end' : z.at > 110 ? 'start' : 'middle'
          const y = z.at > 70 && z.at < 110 ? p.y - 10 : p.y
          return (
            <text key={`t${z.label}`} x={p.x} y={y} textAnchor={anchor}>
              <tspan className={LABEL}>{z.label}</tspan>
              <tspan x={p.x} dy={15} className={SUBLABEL}>
                {z.range}
              </tspan>
            </text>
          )
        })}
        {/* Seated listener facing the screen (left) */}
        <rect x={cx - 6} y={cy + 4} width={34} height={14} rx={3} className="fill-raised stroke-border-strong" />
        <circle cx={cx} cy={cy - 4} r={10} className="fill-raised stroke-fg-muted" strokeWidth={1.5} />
        <path d={`M ${cx - 9} ${cy - 9} L ${cx - 16} ${cy - 4} L ${cx - 9} ${cy + 1}`} className="fill-fg-muted" />
        <text x={30} y={cy - 6} className={SUBLABEL}>
          0°
        </text>
      </svg>
    </Figure>
  )
}

/** Top view: projector, lens, screen width and the throw distance between them. */
export function ThrowDiagram() {
  return (
    <Figure
      label="Top view of a projector throwing an image onto a screen. Throw distance is the throw ratio times the image width."
      caption={
        <>
          <span className="font-medium text-fg-muted">Throw distance = throw ratio × image width.</span> Measured from the front of the lens to the screen.
        </>
      }
    >
      <svg viewBox="0 0 420 220" className="mx-auto block h-auto w-full max-w-[460px]">
        {/* Screen */}
        <rect x={30} y={30} width={8} height={150} rx={2} className="fill-fg-subtle" />
        {/* Light cone */}
        <path d="M 38 30 L 336 100 L 336 110 L 38 180 Z" className="fill-accent-soft" />
        <line x1={38} y1={30} x2={336} y2={100} className="stroke-accent" strokeWidth={1} />
        <line x1={38} y1={180} x2={336} y2={110} className="stroke-accent" strokeWidth={1} />
        {/* Projector */}
        <rect x={336} y={84} width={56} height={42} rx={5} className="fill-raised stroke-border-strong" />
        <rect x={330} y={96} width={8} height={18} rx={2} className="fill-accent" />
        {/* Image width dimension */}
        <line x1={18} y1={30} x2={18} y2={180} className="stroke-fg-subtle" strokeWidth={1} />
        <line x1={13} y1={30} x2={23} y2={30} className="stroke-fg-subtle" />
        <line x1={13} y1={180} x2={23} y2={180} className="stroke-fg-subtle" />
        <text x={14} y={105} textAnchor="middle" transform="rotate(-90 14 105)" className={LABEL}>
          Image width
        </text>
        {/* Throw distance dimension */}
        <line x1={38} y1={204} x2={334} y2={204} className="stroke-fg-subtle" strokeWidth={1} />
        <line x1={38} y1={199} x2={38} y2={209} className="stroke-fg-subtle" />
        <line x1={334} y1={199} x2={334} y2={209} className="stroke-fg-subtle" />
        <rect x={130} y={195} width={112} height={18} className="fill-panel" />
        <text x={186} y={208} textAnchor="middle" className={LABEL}>
          Throw distance
        </text>
        <text x={364} y={146} textAnchor="middle" className={SUBLABEL}>
          Projector
        </text>
      </svg>
    </Figure>
  )
}

/** Top view: seat and screen, with the 30 and 40 degree viewing angles. */
export function ViewingAngle() {
  const cx = 210
  const cy = 232
  const d = 190
  // Half-widths of the screen that fill 30 and 40 degrees from distance d.
  const w30 = r1(d * Math.tan(rad(15)))
  const w40 = r1(d * Math.tan(rad(20)))
  const sy = cy - d
  return (
    <Figure
      label="Top view of a seat and a screen. The image fills 30 degrees of view at the SMPTE minimum and 40 degrees at the THX recommendation."
      caption="Same seat, two screen sizes. Viewing angle is measured horizontally from the eyes to the left and right edges of the image."
    >
      <svg viewBox="0 0 420 262" className="mx-auto block h-auto w-full max-w-[460px]">
        <path d={`M ${cx} ${cy} L ${cx - w40} ${sy} L ${cx + w40} ${sy} Z`} className="fill-accent-soft stroke-accent" strokeWidth={1} />
        <path d={`M ${cx} ${cy} L ${cx - w30} ${sy} L ${cx + w30} ${sy} Z`} className="fill-none stroke-fg-muted" strokeWidth={1} strokeDasharray="4 4" />
        <rect x={cx - w40} y={sy - 8} width={w40 * 2} height={6} rx={2} className="fill-accent" />
        <rect x={cx - w30} y={sy - 16} width={w30 * 2} height={5} rx={2} className="fill-fg-subtle" />
        <text x={cx + w40 + 10} y={sy + 6} className={LABEL}>
          40° THX
        </text>
        <text x={cx - w40 - 10} y={sy + 6} textAnchor="end" className={LABEL}>
          30° SMPTE
        </text>
        <line x1={cx - w40 - 6} y1={sy + 2} x2={cx - w30} y2={sy - 12} className="stroke-fg-subtle" strokeWidth={0.75} />
        {/* Distance */}
        <line x1={cx + w40 + 46} y1={sy} x2={cx + w40 + 46} y2={cy} className="stroke-fg-subtle" />
        <line x1={cx + w40 + 41} y1={cy} x2={cx + w40 + 51} y2={cy} className="stroke-fg-subtle" />
        <text x={cx + w40 + 56} y={(sy + cy) / 2} className={SUBLABEL}>
          Seat
        </text>
        <text x={cx + w40 + 56} y={(sy + cy) / 2 + 15} className={SUBLABEL}>
          distance
        </text>
        <Head x={cx} y={cy} />
      </svg>
    </Figure>
  )
}

function MiniRoom({ title, subs, note }: { title: string; subs: { x: number; y: number }[]; note: string }) {
  // Room 100 x 130, screen on the top wall, seat about 60% back (38% from the rear wall).
  return (
    <div className="min-w-0">
      <svg viewBox="0 0 112 150" className="block h-auto w-full" aria-hidden="true">
        <rect x={6} y={6} width={100} height={138} rx={3} className="fill-bg stroke-border-strong" />
        <rect x={31} y={8} width={50} height={4} rx={1} className="fill-fg-subtle" />
        <rect x={38} y={88} width={36} height={14} rx={3} className="fill-raised stroke-border-strong" />
        <circle cx={56} cy={95} r={4} className="fill-fg-muted" />
        {subs.map((s) => (
          <rect key={`${s.x}-${s.y}`} x={s.x - 7} y={s.y - 7} width={14} height={14} rx={2.5} className="fill-accent" />
        ))}
      </svg>
      <p className="mt-2 text-[13px]/5 font-medium text-fg-muted">{title}</p>
      <p className="text-xs/5 text-pretty text-fg-subtle">{note}</p>
    </div>
  )
}

/** Three plans: one sub at a quarter point, two at opposite midpoints, four at all midpoints. */
export function SubPlacement() {
  return (
    <Figure label="Room plans showing subwoofer positions: one sub at the front wall quarter point, two subs at the front and back wall midpoints, four subs at the midpoint of each wall.">
      <div className="grid grid-cols-3 gap-3 sm:gap-6">
        <MiniRoom title="One sub" note="Front wall, a quarter in from the side" subs={[{ x: 31, y: 19 }]} />
        <MiniRoom title="Two subs" note="Front and back wall midpoints" subs={[{ x: 56, y: 21 }, { x: 56, y: 133 }]} />
        <MiniRoom
          title="Four subs"
          note="Every wall midpoint"
          subs={[
            { x: 56, y: 21 },
            { x: 56, y: 133 },
            { x: 17, y: 75 },
            { x: 95, y: 75 },
          ]}
        />
      </div>
    </Figure>
  )
}

function Box({ children, accent }: { children: React.ReactNode; accent?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex h-9 min-w-0 shrink items-center justify-center rounded-md border px-2.5 text-[13px]/5 font-medium whitespace-nowrap sm:px-3.5 sm:text-sm/5',
        accent ? 'border-accent/40 bg-accent-soft text-fg' : 'border-border-strong bg-raised text-fg-muted'
      )}
    >
      {children}
    </span>
  )
}

function Flow({ label, note, children }: { label: string; note: string; children: React.ReactNode }) {
  return (
    <div className="py-4 first:pt-0 last:pb-0">
      <p className="text-sm/6 font-medium text-fg">{label}</p>
      <p className="text-[13px]/5 text-pretty text-fg-subtle">{note}</p>
      <div className="mt-3 flex items-center gap-1.5 sm:gap-2.5">{children}</div>
    </div>
  )
}

function Hop({ tag }: { tag?: string }) {
  return (
    <span className="flex shrink-0 flex-col items-center text-fg-subtle">
      {tag && <span className="text-[11px]/3 font-medium text-accent-ink">{tag}</span>}
      <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
    </span>
  )
}

/** The two good HDMI wiring plans. */
export function HdmiPaths() {
  return (
    <figure className="my-8 divide-y divide-border rounded-xl border border-border bg-panel p-4 shadow-card sm:p-6">
      <Flow label="Through the receiver" note="The receiver needs an HDMI 2.1 input per console and an HDMI 2.1 output.">
        <Box>Sources</Box>
        <Hop />
        <Box accent>Receiver</Box>
        <Hop />
        <Box>TV</Box>
      </Flow>
      <Flow label="Into the TV, sound back over eARC" note="The receiver only needs eARC. The TV handles 4K 120 and VRR.">
        <Box>Consoles</Box>
        <Hop />
        <Box>TV</Box>
        <Hop tag="eARC" />
        <Box accent>Receiver</Box>
      </Flow>
    </figure>
  )
}
