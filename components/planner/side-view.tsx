'use client'

/**
 * The room from the side, display wall on the left: screen height, seats on
 * their risers, ear level, ceiling height and each pair of ceiling speakers
 * with its elevation angle from the main seat.
 */
import { formatLengthShort, type UnitSystem } from '@/lib/planner/units'
import type { Plan } from '@/lib/planner/plan'
import { EAR_HEIGHT_FT, SEAT_DEPTH_FT } from '@/lib/planner/placement'
import type { DisplayType } from '@/lib/planner/state'
import { useWidth } from './use-width'

const PAD = { top: 22, right: 48, bottom: 22, left: 48 }
const MAX_H = 320
const HALO = { paintOrder: 'stroke', stroke: 'var(--panel)', strokeWidth: 4, strokeLinejoin: 'round' } as const

export function SideView({ plan, units, displayType }: { plan: Plan; units: UnitSystem; displayType: DisplayType }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const { frame, seating, screen, speakers } = plan
  const D = frame.depthFt
  const H = frame.heightFt
  const s = Math.max(Math.min((width - PAD.left - PAD.right) / D, (MAX_H - PAD.top - PAD.bottom) / H), 4)
  const ox = PAD.left
  const oy = PAD.top
  const svgH = oy + H * s + PAD.bottom
  const X = (y: number) => ox + y * s
  const Z = (z: number) => oy + (H - z) * s
  const len = (ft: number) => formatLengthShort(ft, units)

  const main = seating.main
  const earZ = EAR_HEIGHT_FT
  const rows = [...new Map(seating.seats.map((seat) => [seat.row, seat])).values()]

  // One marker per front-to-back position (left and right share it).
  const overhead = [...new Map(speakers.speakers.filter((p) => p.overhead).map((p) => [p.id.slice(1), p])).values()]
  const proj = displayType === 'projector' ? plan.projector : null

  return (
    <div ref={ref} className="w-full">
      <svg
        width={width}
        height={svgH}
        viewBox={`0 0 ${width} ${svgH}`}
        role="img"
        aria-label={`Side view: ${len(H)} ceiling, screen from ${len(screen.bottomFt)} to ${len(screen.topFt)} off the floor, ears at ${len(earZ)}.`}
        className="block max-w-full overflow-visible font-sans text-[11px] tabular-nums select-none"
      >
        {/* Room */}
        <rect x={X(0)} y={Z(H)} width={D * s} height={H * s} className="fill-bg stroke-border-strong" strokeWidth={1.5} rx={2} />

        {/* Ceiling height */}
        <g className="stroke-fg-subtle">
          <line x1={X(D) + 22} x2={X(D) + 22} y1={Z(H)} y2={Z(0)} />
          <line x1={X(D) + 18} x2={X(D) + 26} y1={Z(H)} y2={Z(H)} />
          <line x1={X(D) + 18} x2={X(D) + 26} y1={Z(0)} y2={Z(0)} />
          <text
            x={X(D) + 28}
            y={Z(H / 2)}
            textAnchor="middle"
            transform={`rotate(90 ${X(D) + 28} ${Z(H / 2)})`}
            className="fill-fg-muted stroke-none"
          >
            {len(H)} ceiling
          </text>
        </g>

        {/* Screen and its edges */}
        <rect x={X(0) + 1} y={Z(screen.topFt)} width={displayType === 'tv' ? 5 : 3} height={screen.heightFt * s} rx={1} className={screen.tooTall ? 'fill-err' : 'fill-fg'} />
        <text x={X(0) - 6} y={Z(screen.topFt) + 4} textAnchor="end" className="fill-fg-muted">
          {len(screen.topFt)}
        </text>
        <text x={X(0) - 6} y={Z(screen.bottomFt) + 4} textAnchor="end" className="fill-fg-muted">
          {len(screen.bottomFt)}
        </text>

        {/* Ear level and sightline to the top of the image */}
        <line x1={X(0)} x2={X(main.y)} y1={Z(earZ)} y2={Z(earZ)} className="stroke-fg-subtle/50" strokeDasharray="1 3" strokeLinecap="round" />
        <line x1={X(main.y)} y1={Z(earZ)} x2={X(0) + 3} y2={Z(screen.topFt)} className="stroke-fg-subtle/50" strokeDasharray="1 3" strokeLinecap="round" />
        <text x={X(Math.min(main.y * 0.45, main.y - 2))} y={Z(earZ) + 14} className="fill-fg-subtle" style={HALO}>
          ears {len(earZ)}
        </text>

        {/* Projector */}
        {proj?.fits && (
          <g>
            <line x1={X(proj.suggestedFt)} y1={Z(H) + 16} x2={X(0) + 3} y2={Z(screen.topFt)} className="stroke-info/60" strokeDasharray="3 3" />
            <line x1={X(proj.suggestedFt)} y1={Z(H) + 16} x2={X(0) + 3} y2={Z(screen.bottomFt)} className="stroke-info/60" strokeDasharray="3 3" />
            <line x1={X(proj.suggestedFt) + 4} x2={X(proj.suggestedFt) + 4} y1={Z(H)} y2={Z(H) + 10} className="stroke-fg-muted" />
            <rect x={X(proj.suggestedFt) - 2} y={Z(H) + 10} width={22} height={12} rx={3} className="fill-raised stroke-fg-muted" strokeWidth={1.25} />
          </g>
        )}

        {/* Seats on risers */}
        {rows.map((seat) => {
          const x0 = X(seat.y - SEAT_DEPTH_FT / 2 + 0.35)
          const w = SEAT_DEPTH_FT * s
          const floor = seat.floorFt
          return (
            <g key={seat.row}>
              {floor > 0 && (
                <rect x={x0 - 0.4 * s} y={Z(floor)} width={Math.min(X(D) - (x0 - 0.4 * s), 6 * s)} height={floor * s} className="fill-raised/70 stroke-border" />
              )}
              <path
                d={`M ${x0} ${Z(floor + 1.5)} L ${x0 + w * 0.82} ${Z(floor + 1.5)} L ${x0 + w * 0.82} ${Z(floor + 3.4)} L ${x0 + w} ${Z(floor + 3.4)} L ${x0 + w} ${Z(floor)} L ${x0} ${Z(floor)} Z`}
                className={seat.outside ? 'fill-err-soft stroke-err' : 'fill-raised stroke-border-strong'}
              />
              <circle
                cx={X(seat.y)}
                cy={Z(floor + earZ)}
                r={Math.max(Math.min(0.32 * s, 7), 3)}
                className={seat.row === 1 ? 'fill-accent stroke-panel' : 'fill-fg-subtle stroke-panel'}
                strokeWidth={1.5}
              />
            </g>
          )
        })}

        {/* Ceiling speakers with elevation from the main seat */}
        {overhead.map((p) => (
          <g key={p.id}>
            <line x1={X(main.y)} y1={Z(earZ)} x2={X(p.y)} y2={Z(H)} className={p.ok ? 'stroke-fg-subtle/60' : 'stroke-warn/70'} strokeDasharray="3 3" />
            <rect x={X(p.y) - 7} y={Z(H)} width={14} height={4} rx={1} className={p.ok ? 'fill-fg-muted' : 'fill-warn'} />
            <text x={X(p.y)} y={Z(H) + 16} textAnchor="middle" className={p.ok ? 'fill-fg-muted' : 'fill-warn'} style={HALO}>
              {Math.round(p.angleDeg)}°
            </text>
          </g>
        ))}

        {/* Floor label */}
        <text x={X(0)} y={Z(0) + 15} className="fill-fg-subtle">
          Display wall
        </text>
        <text x={X(D)} y={Z(0) + 15} textAnchor="end" className="fill-fg-subtle">
          Back wall
        </text>
      </svg>
    </div>
  )
}
