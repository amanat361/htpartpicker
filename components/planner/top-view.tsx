'use client'

/**
 * The room from above, to scale: display wall at the top, seats, speakers at
 * their Dolby angles from the main seat, ceiling speakers as rings, subs,
 * the viewing angle and the room's dimensions. Drawn at 1:1 pixels so labels
 * keep their size on a phone.
 */
import { formatLengthShort, type UnitSystem } from '@/lib/planner/units'
import type { Plan } from '@/lib/planner/plan'
import { SEAT_DEPTH_FT, SEAT_WIDTH_FT } from '@/lib/planner/placement'
import type { DisplayType } from '@/lib/planner/state'
import { useWidth } from './use-width'

const PAD = { top: 40, right: 56, bottom: 14, left: 40 }
const MAX_H = 620
/** Text outline so labels stay legible over lines. */
const HALO = { paintOrder: 'stroke', stroke: 'var(--panel)', strokeWidth: 4, strokeLinejoin: 'round' } as const

export function TopView({ plan, units, displayType }: { plan: Plan; units: UnitSystem; displayType: DisplayType }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const { frame, seating, screen, speakers, subs } = plan
  const W = frame.frontWidthFt
  const D = frame.depthFt

  const s = Math.max(Math.min((width - PAD.left - PAD.right) / W, (MAX_H - PAD.top - PAD.bottom) / D), 4)
  const roomW = W * s
  const roomH = D * s
  const ox = PAD.left + Math.max((width - PAD.left - PAD.right - roomW) / 2, 0)
  const oy = PAD.top
  const svgH = oy + roomH + PAD.bottom
  const X = (x: number) => ox + x * s
  const Y = (y: number) => oy + y * s

  const main = seating.main
  const cx = W / 2
  const halfScreen = Math.min(screen.widthFt / 2, W / 2)
  const earLevel = speakers.speakers.filter((p) => !p.overhead)
  const overhead = speakers.speakers.filter((p) => p.overhead)
  const proj = displayType === 'projector' ? plan.projector : null
  const len = (ft: number) => formatLengthShort(ft, units)

  // Angle label along the line from the seat, clear of the seats.
  const along = (x: number, y: number) => {
    const d = Math.hypot(x - main.x, y - main.y)
    const r = Math.min(Math.max(d * 0.5, 3.4), Math.max(d - 1.2, 0))
    return { x: main.x + ((x - main.x) / (d || 1)) * r, y: main.y + ((y - main.y) / (d || 1)) * r }
  }

  // Where the rotated "11' to seat" label sits, so ceiling labels can steer clear of it.
  const seatDimMidY = (Y(0) + Y(main.y)) / 2
  const seatDimHalf = (`${len(main.y)} to seat`.length * 6.2) / 2 + 6

  return (
    <div ref={ref} className="w-full">
      <svg
        width={width}
        height={svgH}
        viewBox={`0 0 ${width} ${svgH}`}
        role="img"
        aria-label={`Top view of a ${len(W)} by ${len(D)} room with the display on the ${len(W)} wall, the main seat ${len(main.y)} back, and ${speakers.speakers.length} speakers.`}
        className="block max-w-full overflow-visible font-sans text-[11px] tabular-nums select-none"
      >
        {/* Width dimension */}
        <DimH x1={X(0)} x2={X(W)} y={oy - 22} label={`${len(W)} display wall`} />
        {/* Depth dimension */}
        <DimV x={ox - 22} y1={Y(0)} y2={Y(D)} label={len(D)} />
        {/* Seat distance */}
        <DimV x={X(W) + 22} y1={Y(0)} y2={Y(main.y)} label={`${len(main.y)} to seat`} labelSide="right" />

        {/* Room */}
        <rect x={X(0)} y={Y(0)} width={roomW} height={roomH} className="fill-bg stroke-border-strong" strokeWidth={1.5} rx={2} />

        {/* Viewing angle wedge */}
        <path
          d={`M ${X(main.x)} ${Y(main.y)} L ${X(cx - halfScreen)} ${Y(0)} L ${X(cx + halfScreen)} ${Y(0)} Z`}
          className="fill-fg/[0.045] stroke-fg-subtle/50"
          strokeDasharray="2 3"
        />

        {/* Projector throw */}
        {proj && (
          <g>
            <rect
              x={X(cx) - 5}
              y={Y(Math.min(proj.minFt, D))}
              width={10}
              height={Math.max(Y(Math.min(proj.maxFt, D)) - Y(Math.min(proj.minFt, D)), 1)}
              rx={2}
              className={proj.fits ? 'fill-info-soft stroke-info/50' : 'fill-err-soft stroke-err/60'}
            />
            {proj.fits && (
              <>
                <line x1={X(cx)} y1={Y(proj.suggestedFt)} x2={X(cx - halfScreen)} y2={Y(0)} className="stroke-info/60" strokeDasharray="3 3" />
                <line x1={X(cx)} y1={Y(proj.suggestedFt)} x2={X(cx + halfScreen)} y2={Y(0)} className="stroke-info/60" strokeDasharray="3 3" />
                <rect x={X(cx) - 11} y={Y(proj.suggestedFt)} width={22} height={14} rx={3} className="fill-raised stroke-fg-muted" strokeWidth={1.25} />
                <circle cx={X(cx)} cy={Y(proj.suggestedFt) + 2} r={2.5} className="fill-info" />
              </>
            )}
          </g>
        )}

        {/* Lines from the main seat to ear-level speakers */}
        {earLevel.map((p) => (
          <line
            key={`l-${p.id}`}
            x1={X(main.x)}
            y1={Y(main.y)}
            x2={X(p.x)}
            y2={Y(p.y)}
            className={p.ok ? 'stroke-fg-subtle/45' : 'stroke-warn/70'}
            strokeDasharray="1 3"
            strokeLinecap="round"
          />
        ))}

        {/* Display */}
        <rect
          x={X(cx - halfScreen)}
          y={Y(0) + 1}
          width={halfScreen * 2 * s}
          height={displayType === 'tv' ? 5 : 3}
          rx={1}
          className={screen.tooWide ? 'fill-err' : 'fill-fg'}
        />
        {/* Above the display line, clear of the center speaker. */}
        <text x={X(cx)} y={Y(0) - 6} textAnchor="middle" className="fill-fg-muted" style={HALO}>
          {Math.round(screen.diagonalIn)} in {displayType === 'tv' ? 'TV' : 'screen'}
        </text>

        {/* Seats */}
        {seating.seats.map((seat) => (
          <rect
            key={`s-${seat.row}-${seat.index}`}
            x={X(seat.x - SEAT_WIDTH_FT / 2 + 0.15)}
            y={Y(seat.y - SEAT_DEPTH_FT / 2 + 0.35)}
            width={(SEAT_WIDTH_FT - 0.3) * s}
            height={SEAT_DEPTH_FT * s}
            rx={Math.min(6, s * 0.4)}
            className={seat.outside ? 'fill-err-soft stroke-err' : 'fill-raised stroke-border-strong'}
            strokeDasharray={seat.outside ? '3 2' : undefined}
          />
        ))}
        {/* Main seat (ears) */}
        <circle cx={X(main.x)} cy={Y(main.y)} r={4.5} className="fill-accent stroke-panel" strokeWidth={1.5} />

        {/* Viewing angle */}
        <text x={X(main.x) + 6} y={Y(Math.max(main.y - 2.6, 1.6))} className="fill-fg-muted" style={HALO}>
          {plan.size.chosenDeg.toFixed(0)}° view
        </text>

        {/* Subs */}
        {subs.subs.map((sub, i) => {
          // A sub on the same spot as a speaker (front wall middle, under the
          // center) is drawn just beside it so both stay visible.
          const clash = earLevel.some((p) => Math.abs(X(p.x) - X(sub.x)) < 18 && Math.abs(Y(p.y) - Y(sub.y)) < 18)
          const sx = X(sub.x) + (clash ? 24 : 0)
          return (
            <g key={`sub-${i}`}>
              <rect x={sx - 8} y={Y(sub.y) - 8} width={16} height={16} rx={3} className="fill-raised stroke-fg-muted" strokeWidth={1.25} />
              <circle cx={sx} cy={Y(sub.y)} r={4} className="fill-none stroke-fg-muted" strokeWidth={1.25} />
            </g>
          )
        })}

        {/* Ear-level speakers */}
        {earLevel.map((p) => {
          const right = p.x > main.x + 0.01
          const a = along(p.x, p.y)
          const towardX = main.x - p.x
          const towardY = main.y - p.y
          const d = Math.hypot(towardX, towardY) || 1
          const lx = X(p.x) + (towardX / d) * 15
          const ly = Y(p.y) + (towardY / d) * 15 + 4
          return (
            <g key={p.id}>
              <rect x={X(p.x) - 6} y={Y(p.y) - 6} width={12} height={12} rx={2.5} className={p.ok ? 'fill-fg' : 'fill-warn'} />
              <text x={lx} y={ly} textAnchor="middle" className="fill-fg font-medium" style={HALO}>
                {p.id}
              </text>
              {right && (
                <text x={X(a.x) + 4} y={Y(a.y) - 4} className={p.ok ? 'fill-fg-subtle' : 'fill-warn'} style={HALO}>
                  {Math.round(p.angleDeg)}°
                </text>
              )}
            </g>
          )
        })}

        {/* Ceiling speakers */}
        {overhead.map((p) => {
          const right = p.x > main.x + 0.01
          // The right-hand label carries the elevation, unless it would run off the drawing or into
          // the seat-distance label (narrow phones; the table below still lists it). It may cross
          // the dimension line itself: the halo keeps both legible. About 6.2 px per character.
          const withAngle = `${p.id} ${Math.round(p.angleDeg)}°`
          const end = X(p.x) + 12 + withAngle.length * 6.2
          const hitsDimLabel = end > X(W) + 14 && Math.abs(Y(p.y) - seatDimMidY) < seatDimHalf
          const text = right && end < width - 2 && !hitsDimLabel ? withAngle : p.id
          return (
            <g key={p.id}>
              <circle cx={X(p.x)} cy={Y(p.y)} r={8} className={p.ok ? 'fill-panel stroke-fg-muted' : 'fill-panel stroke-warn'} strokeWidth={1.25} strokeDasharray="2.5 2" />
              <circle cx={X(p.x)} cy={Y(p.y)} r={3} className={p.ok ? 'fill-fg-muted' : 'fill-warn'} />
              <text
                x={X(p.x) + (right ? 12 : -12)}
                y={Y(p.y) + 4}
                textAnchor={right ? 'start' : 'end'}
                className={p.ok ? 'fill-fg-muted' : 'fill-warn'}
                style={HALO}
              >
                {text}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

function DimH({ x1, x2, y, label }: { x1: number; x2: number; y: number; label: string }) {
  return (
    <g className="stroke-fg-subtle">
      <line x1={x1} x2={x2} y1={y} y2={y} strokeWidth={1} />
      <line x1={x1} x2={x1} y1={y - 4} y2={y + 4} strokeWidth={1} />
      <line x1={x2} x2={x2} y1={y - 4} y2={y + 4} strokeWidth={1} />
      <text x={(x1 + x2) / 2} y={y - 6} textAnchor="middle" className="fill-fg-muted stroke-none">
        {label}
      </text>
    </g>
  )
}

function DimV({
  x,
  y1,
  y2,
  label,
  labelSide = 'left',
}: {
  x: number
  y1: number
  y2: number
  label: string
  labelSide?: 'left' | 'right'
}) {
  const my = (y1 + y2) / 2
  const tx = labelSide === 'left' ? x - 6 : x + 6
  return (
    <g className="stroke-fg-subtle">
      <line x1={x} x2={x} y1={y1} y2={y2} strokeWidth={1} />
      <line x1={x - 4} x2={x + 4} y1={y1} y2={y1} strokeWidth={1} />
      <line x1={x - 4} x2={x + 4} y1={y2} y2={y2} strokeWidth={1} />
      <text
        x={tx}
        y={my}
        textAnchor="middle"
        transform={`rotate(${labelSide === 'left' ? -90 : 90} ${tx} ${my})`}
        className="fill-fg-muted stroke-none"
      >
        {label}
      </text>
    </g>
  )
}
