'use client'

/**
 * Planner readouts: screen size against SMPTE and THX, TV or projector,
 * projector throw, things to fix, the speaker placement table and the
 * subwoofer spots.
 */
import { CircleCheck, CircleX, Info, Monitor, Projector, TriangleAlert, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/catalyst/button'
import { maxDiagonalForThrow } from '@/lib/build/geometry'
import type { Plan } from '@/lib/planner/plan'
import { MAX_VERTICAL_ANGLE_DEG, SEAT_WIDTH_FT, SUB_CRAWL, speakerLabel } from '@/lib/planner/placement'
import {
  BACK_CLEARANCE_FT,
  THX_BACK_ROW_DEG,
  projectorBrowseHref,
  screenBrowseHref,
  tvBrowseHref,
  type SizeVerdict,
} from '@/lib/planner/screen'
import type { DisplayType } from '@/lib/planner/state'
import { formatLength, type UnitSystem } from '@/lib/planner/units'
import { cn } from '@/lib/ui/cn'

export function Panel({
  title,
  aside,
  className,
  children,
}: {
  title: string
  aside?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <section aria-label={title} className={cn('rounded-xl border border-border bg-panel shadow-card', className)}>
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
        <h2 className="text-sm/6 font-semibold text-fg">{title}</h2>
        {aside}
      </div>
      <div className="px-4 py-4 sm:px-5">{children}</div>
    </section>
  )
}

const MOUNT_SPOT: Record<'ahead' | 'over' | 'behind', string> = {
  ahead: 'in front of the seats',
  over: 'on the ceiling over the main seat',
  behind: 'behind the main seat',
}

const VERDICT: Record<SizeVerdict, { label: string; tone: string }> = {
  'too-small': { label: 'Too small for the seat', tone: 'text-warn' },
  'below-smpte': { label: 'Below SMPTE minimum', tone: 'text-warn' },
  recommended: { label: 'Recommended range', tone: 'text-ok' },
  immersive: { label: 'Immersive', tone: 'text-info' },
  'too-big': { label: 'Too big for the seat', tone: 'text-warn' },
}

export function Chip({ tone, children }: { tone: string; children: React.ReactNode }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5 text-xs/5 font-medium whitespace-nowrap', tone)}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  )
}

// ---------------------------------------------------------------------------
// Screen size
// ---------------------------------------------------------------------------

export function SizePanel({
  plan,
  units,
  displayType,
  tvCount,
}: {
  plan: Plan
  units: UnitSystem
  displayType: DisplayType
  /** TVs in the catalog inside the SMPTE to immersive range; undefined while loading. */
  tvCount: number | undefined
}) {
  const { size, display } = plan
  const lo = size.scaleMinIn
  const hi = size.scaleMaxIn
  const pct = (v: number) => `${(Math.min(Math.max((v - lo) / (hi - lo), 0), 1) * 100).toFixed(2)}%`
  const v = VERDICT[size.verdict]
  const AdviceIcon = display.suits === 'tv' ? Monitor : Projector

  return (
    <Panel title="Screen size" aside={<Chip tone={v.tone}>{v.label}</Chip>}>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-3xl/9 font-semibold tracking-tight text-fg tabular-nums">
          {Math.round(size.chosenIn)}
          <span className="ml-1 text-base font-normal text-fg-muted">in</span>
        </span>
        <span className="text-sm/6 text-fg-muted tabular-nums">
          fills {size.chosenDeg.toFixed(1)}° of your view from {formatLength(plan.seating.main.y, units)}
        </span>
      </p>

      {/* Scale: 25 to 60 degrees from the main seat */}
      <div className="mt-5" aria-hidden="true">
        <div className="relative h-2.5 rounded-full bg-fg/8">
          <div className="absolute inset-y-0 rounded-l-sm bg-ok-soft" style={{ left: pct(size.smpteIn), width: `calc(${pct(size.thxIn)} - ${pct(size.smpteIn)})` }} />
          <div className="absolute inset-y-0 bg-info-soft" style={{ left: pct(size.thxIn), width: `calc(${pct(size.immersiveIn)} - ${pct(size.thxIn)})` }} />
          {[size.smpteIn, size.thxIn, size.immersiveIn].map((t) => (
            <div key={t} className="absolute -inset-y-1 w-px bg-fg-subtle/70" style={{ left: pct(t) }} />
          ))}
          <div
            className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-panel bg-accent shadow-card"
            style={{ left: pct(size.chosenIn) }}
          />
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3 text-xs/4">
        <ScaleStop label="SMPTE" angle={30} sizeIn={size.smpteIn} />
        <ScaleStop label="THX" angle={40} sizeIn={size.thxIn} />
        <ScaleStop label="Immersive" angle={50} sizeIn={size.immersiveIn} />
      </dl>

      {/* Advice that only repeats the choice already made ("Projector territory" on a projector) is noise. */}
      {!(displayType === 'projector' && display.suits === 'projector') && (
      <div className="mt-5 flex gap-3 border-t border-border pt-4">
        <AdviceIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-fg-subtle" strokeWidth={1.75} />
        <div className="min-w-0">
          <p className="text-sm/6 font-medium text-fg">{display.title}</p>
          <p className="text-sm/6 text-pretty text-fg-muted">{display.detail}</p>
        </div>
      </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {displayType === 'tv' ? (
          // No TVs at this size: a button to an empty list would be a dead end.
          tvCount !== 0 && (
            <Button outline href={tvBrowseHref(size)}>
              Find TVs that fit
              {tvCount !== undefined && <span className="font-normal text-fg-subtle tabular-nums">{tvCount}</span>}
            </Button>
          )
        ) : (
          <>
            <Button outline href={projectorBrowseHref(plan.throw.maxRatio)}>
              Find projectors that fit
            </Button>
            <Button outline href={screenBrowseHref(size.chosenIn)}>
              Find {Math.round(size.chosenIn)} in screens
            </Button>
          </>
        )}
      </div>
    </Panel>
  )
}

function ScaleStop({ label, angle, sizeIn }: { label: string; angle: number; sizeIn: number }) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-fg-subtle">
        {label} <span className="tabular-nums">{angle}°</span>
      </dt>
      <dd className="mt-0.5 text-sm/5 font-medium text-fg tabular-nums">{Math.round(sizeIn)} in</dd>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Projector throw
// ---------------------------------------------------------------------------

export function ThrowPanel({
  plan,
  units,
  fitCount,
}: {
  plan: Plan
  units: UnitSystem
  /** Catalog projectors that fit / all projectors; undefined while loading. */
  fitCount: { fit: number; total: number } | undefined
}) {
  const t = plan.throw
  const p = plan.projector
  const size = Math.round(plan.size.chosenIn)
  const len = (ft: number) => formatLength(ft, units)
  const inches = (ft: number) => (units === 'metric' ? `${Math.round(ft * 30.48)} cm` : `${Math.round(ft * 12)} in`)

  return (
    <Panel title="Projector throw">
      {p ? (
        <div className="space-y-3">
          <div className="flex items-start gap-3">
            {p.fits ? (
              <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ok" strokeWidth={2} />
            ) : (
              <CircleX aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-err" strokeWidth={2} />
            )}
            <div className="min-w-0">
              <p className="text-sm/6 font-medium text-fg">
                {p.fits ? `The ${p.name} fits` : `The ${p.name} needs more room`}
              </p>
              <p className="text-sm/6 text-pretty text-fg-muted tabular-nums">
                {p.ust
                  ? `At ${size} in, place it ${inches(p.minFt)}${p.maxFt - p.minFt > 0.05 ? ` to ${inches(p.maxFt)}` : ''} from the screen, measured from the lens.`
                  : p.fits
                    ? `At ${size} in the lens goes ${len(p.minFt)} to ${len(p.maxFt)} from the screen. Mount it at about ${len(p.suggestedFt)}, ${MOUNT_SPOT[p.mount]}, near the short end where the image is brightest.`
                    : `At ${size} in the lens needs at least ${len(p.minFt)}; the room leaves ${len(t.maxThrowFt)} after ${BACK_CLEARANCE_FT} ft for the projector body. Go down to ${Math.floor(maxDiagonalForThrow((p.minFt * 12) / t.imageWidthIn, t.maxThrowFt, plan.aspect))} in or pick a shorter throw.`}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-1">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-sm/6 text-fg-muted">Lens to screen, up to</span>
            <span className="text-xl/7 font-semibold text-fg tabular-nums">{len(t.maxThrowFt)}</span>
          </p>
          <p className="text-sm/6 text-pretty text-fg-muted tabular-nums">
            At {size} in, any projector with a throw ratio of {t.maxRatio.toFixed(2)} or less fits, leaving {BACK_CLEARANCE_FT} ft
            behind the lens.
            {fitCount !== undefined && fitCount.total > 0 && ` ${fitCount.fit} of ${fitCount.total} projectors in the catalog fit.`}
          </p>
        </div>
      )}
    </Panel>
  )
}

// ---------------------------------------------------------------------------
// Things to fix
// ---------------------------------------------------------------------------

type Finding = { tone: 'err' | 'warn' | 'info'; text: string }

const TONE: Record<Finding['tone'], { icon: LucideIcon; className: string }> = {
  err: { icon: CircleX, className: 'text-err' },
  warn: { icon: TriangleAlert, className: 'text-warn' },
  info: { icon: Info, className: 'text-info' },
}

export function findingsFor(plan: Plan, units: UnitSystem, seatsPerRow: number): Finding[] {
  const out: Finding[] = []
  const len = (ft: number) => formatLength(ft, units)
  const { seating, screen, speakers, frame } = plan
  if (seating.rowsPastBackWall.length > 0) {
    const rows = seating.rowsPastBackWall
    out.push({
      tone: 'err',
      text: `${rows.length === 1 ? `Row ${rows[0]} runs` : `Rows ${rows.join(', ')} run`} past the back wall. Move the main seat forward or drop a row; rows are 6 ft apart for recliners.`,
    })
  }
  if (seating.rowTooWide) {
    out.push({
      tone: 'err',
      text: `${seatsPerRow} seats need about ${len(seatsPerRow * SEAT_WIDTH_FT)}; the display wall is ${len(frame.frontWidthFt)} wide.`,
    })
  }
  if (screen.tooWide) out.push({ tone: 'err', text: `A ${Math.round(screen.diagonalIn)} in image is ${len(screen.widthFt)} wide, too wide for a ${len(frame.frontWidthFt)} wall with speakers beside it.` })
  if (screen.tooTall) out.push({ tone: 'err', text: `A ${Math.round(screen.diagonalIn)} in image is ${len(screen.heightFt)} tall; it won't fit between an 18 in bottom edge and the ceiling.` })
  if (screen.topAngleDeg > MAX_VERTICAL_ANGLE_DEG) {
    out.push({ tone: 'warn', text: `The top of the image is ${screen.topAngleDeg.toFixed(0)}° above eye level; SMPTE suggests ${MAX_VERTICAL_ANGLE_DEG}° at most. Sit farther back or go smaller.` })
  }
  if (speakers.frontsBehindScreen) {
    out.push({ tone: 'warn', text: 'The image is wider than Dolby’s 30° front speaker angle, so the fronts land behind it. Use an acoustically transparent screen or a smaller image.' })
  }
  if (plan.backRowDeg !== null && plan.backRowBelowThx) {
    out.push({ tone: 'info', text: `The back row sees ${plan.backRowDeg.toFixed(0)}°; THX suggests at least ${THX_BACK_ROW_DEG}° from the last row.` })
  }
  const close = speakers.speakers.filter((s) => s.tooClose)
  if (close.length > 0) {
    out.push({ tone: 'warn', text: `${close.map((s) => s.label).join(', ')} ${close.length === 1 ? 'ends' : 'end'} up right beside the main seat. Leave more room behind the seats.` })
  }
  const off = speakers.speakers.filter((s) => !s.inRange && !s.tooClose)
  if (off.length > 0) {
    out.push({ tone: 'warn', text: `${off.map((s) => s.label).join(', ')} can't reach Dolby's angle in this room. The table shows where ${off.length === 1 ? 'it lands' : 'they land'}.` })
  }
  return out
}

export function Findings({ findings }: { findings: readonly Finding[] }) {
  if (findings.length === 0) return null
  return (
    <section aria-label="Things to fix" className="rounded-xl border border-border bg-panel shadow-card">
      <ul className="divide-y divide-border">
        {findings.map((f, i) => {
          const T = TONE[f.tone]
          return (
            <li key={i} className="flex gap-3 px-4 py-3 text-sm/6 text-fg sm:px-5">
              <T.icon aria-hidden="true" className={cn('mt-1 size-4 shrink-0', T.className)} strokeWidth={2} />
              <span className="min-w-0 text-pretty">{f.text}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Speakers
// ---------------------------------------------------------------------------

export function SpeakerTable({ plan, units }: { plan: Plan; units: UnitSystem }) {
  const rows = plan.speakers.speakers
  if (rows.length === 0) return null
  return (
    <div>
      <h2 className="text-lg/7 font-semibold tracking-[-0.01em] text-fg">Speaker placement</h2>
      <p className="text-sm/6 text-fg-muted">Angles from the main seat. Ceiling speakers show elevation seen from the side, as Dolby specifies it.</p>
      <table className="mt-3 w-full text-sm/5">
        <thead>
          <tr className="border-b border-border-strong text-left text-xs/4 text-fg-subtle">
            <th scope="col" className="py-2 pr-3 font-medium">Speaker</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">Dolby</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">Lands at</th>
            <th scope="col" className="py-2 text-right font-medium max-sm:hidden">From seat</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id} className="border-b border-border transition-colors duration-150 hover:bg-raised">
              <th scope="row" className="py-2.5 pr-3 text-left font-normal">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="w-8 shrink-0 font-mono text-xs/4 text-fg-subtle">{s.id}</span>
                  <span className="truncate text-fg">{speakerLabel(s.id)}</span>
                </span>
              </th>
              <td className="py-2.5 pr-3 text-right whitespace-nowrap text-fg-muted tabular-nums">
                {s.spec.min === s.spec.max ? `${s.spec.min}°` : `${s.spec.min}–${s.spec.max}°`}
              </td>
              <td className={cn('py-2.5 pr-3 text-right whitespace-nowrap tabular-nums', s.ok ? 'text-fg' : 'text-warn')}>
                <span className="inline-flex items-center gap-1.5">
                  {!s.ok && <TriangleAlert aria-label="Outside Dolby's range" className="size-3.5" strokeWidth={2} />}
                  {Math.round(s.angleDeg)}°
                </span>
              </td>
              <td className="py-2.5 text-right whitespace-nowrap text-fg-muted tabular-nums max-sm:hidden">{formatLength(s.distanceFt, units)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Subwoofers
// ---------------------------------------------------------------------------

export function SubPanel({ plan }: { plan: Plan }) {
  const { subs, advice } = plan.subs
  if (subs.length === 0) return null
  return (
    <Panel title={subs.length === 1 ? 'Subwoofer' : `${subs.length} subwoofers`}>
      <ul className="space-y-1 text-sm/6 text-fg">
        {subs.map((s, i) => (
          <li key={i} className="flex items-center gap-2.5">
            <span aria-hidden="true" className="size-2.5 shrink-0 rounded-[3px] border border-fg-muted bg-raised" />
            {s.where}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm/6 text-pretty text-fg-muted">{advice}</p>
      <details className="group mt-3 border-t border-border pt-3">
        <summary className="cursor-pointer rounded text-sm/6 font-medium text-accent-ink marker:text-fg-subtle">How to do a sub crawl</summary>
        <p className="mt-2 text-sm/6 text-pretty text-fg-muted">{SUB_CRAWL.replace(/^Sub crawl: /, '')}</p>
      </details>
    </Panel>
  )
}
