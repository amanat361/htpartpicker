'use client'

/**
 * A compact strip under the build list: channels needed vs available, amp
 * power vs what the speakers want, impedance, subwoofer outputs, and the room
 * (or a way to add one).
 */
import { ChevronRight, Ruler } from 'lucide-react'
import NextLink from 'next/link'
import type { Doc } from '@/convex/_generated/dataModel'
import type { BuildSummary } from '@/lib/compat'
import { formatFeet, formatNumber } from '@/lib/ui/format'
import { cn } from '@/lib/ui/cn'
import { LIVE_ROUTES } from '@/lib/routes'
import { Tooltip } from '@/components/ui/tooltip'
import { powerSummary, SOUNDBAR_LAYOUT, type BuildLine } from './model'

type Tone = 'ok' | 'warn' | 'err' | 'muted'

function Fact({
  label,
  children,
  sub,
  tone = 'muted',
}: {
  label: string
  children: React.ReactNode
  sub?: React.ReactNode
  tone?: Tone
}) {
  return (
    <div className="min-w-0 px-4 py-2.5">
      <dt className="text-xs/5 text-fg-subtle">{label}</dt>
      <dd
        className={cn(
          'mt-0.5 truncate text-sm/5 font-medium tabular-nums',
          tone === 'muted' && 'text-fg',
          tone === 'ok' && 'text-fg',
          tone === 'warn' && 'text-warn',
          tone === 'err' && 'text-err'
        )}
      >
        {children}
      </dd>
      <dd className="truncate text-xs/5 text-fg-subtle tabular-nums">{sub ?? '\u00a0'}</dd>
    </div>
  )
}

const Unit = ({ children }: { children: React.ReactNode }) => (
  <span className="ml-0.5 text-[0.82em] font-normal text-fg-subtle">{children}</span>
)

const Unknown = () => <span className="font-normal text-fg-subtle">–</span>

export function FactsStrip({
  layout,
  lines,
  summary,
  room,
  editable,
}: {
  layout: string
  lines: readonly BuildLine[]
  summary: BuildSummary
  room: Doc<'builds'>['room']
  editable: boolean
}) {
  const power = powerSummary(lines)
  const soundbar = layout === SOUNDBAR_LAYOUT
  const { channelsNeeded, channelsAvailable } = summary
  const chTone: Tone =
    channelsAvailable === null ? 'muted' : channelsAvailable >= channelsNeeded ? 'ok' : 'warn'

  const wattsTone: Tone =
    power.ampWatts === null || power.speakerMinW === null
      ? 'muted'
      : power.ampWatts < power.speakerMinW
        ? 'warn'
        : 'ok'
  const ohmTone: Tone =
    power.minSpeakerOhms === null || power.receiverMinOhms === null
      ? 'muted'
      : power.minSpeakerOhms < power.receiverMinOhms
        ? 'err'
        : 'ok'
  const subTone: Tone =
    power.subOutputs === null || power.subCount === 0 ? 'muted' : power.subCount > power.subOutputs ? 'warn' : 'ok'

  return (
    <section aria-label="Power, channels and room" className="rounded-xl border border-border bg-panel shadow-card">
      {!soundbar && (
        <dl className="grid grid-cols-2 divide-border sm:grid-cols-4 sm:divide-x max-sm:[&>*:nth-child(n+3)]:border-t max-sm:[&>*:nth-child(n+3)]:border-border max-sm:[&>*:nth-child(even)]:border-l max-sm:[&>*:nth-child(even)]:border-border">
          <Fact
            label="Channels"
            tone={chTone}
            sub={channelsAvailable === null ? 'Add a receiver to compare' : `${channelsAvailable} powered`}
          >
            {channelsNeeded}
            <Unit>needed</Unit>
          </Fact>
          <Fact
            label={power.ampSource === 'amplifier' ? 'Amplifier power' : 'Receiver power'}
            tone={wattsTone}
            sub={
              power.speakerMinW !== null && power.speakerMaxW !== null
                ? `Speakers want ${formatNumber(power.speakerMinW, 0)}–${formatNumber(power.speakerMaxW, 0)} W`
                : undefined
            }
          >
            {power.ampWatts === null ? <Unknown /> : formatNumber(power.ampWatts, 0)}
            {power.ampWatts !== null && <Unit>W/ch</Unit>}
          </Fact>
          <Fact
            label="Speaker impedance"
            tone={ohmTone}
            sub={power.receiverMinOhms !== null ? `Receiver rated to ${formatNumber(power.receiverMinOhms)} Ω` : undefined}
          >
            {power.minSpeakerOhms === null ? <Unknown /> : formatNumber(power.minSpeakerOhms)}
            {power.minSpeakerOhms !== null && <Unit>Ω</Unit>}
          </Fact>
          <Fact
            label="Subwoofers"
            tone={subTone}
            sub={
              power.subOutputs !== null
                ? `${power.subOutputs} sub ${power.subOutputs === 1 ? 'output' : 'outputs'} on the receiver`
                : undefined
            }
          >
            {power.subCount}
          </Fact>
        </dl>
      )}
      <RoomLine room={room} editable={editable} estimatedPowerW={summary.estimatedPowerW} bordered={!soundbar} />
    </section>
  )
}

function RoomLine({
  room,
  editable,
  estimatedPowerW,
  bordered,
}: {
  room: Doc<'builds'>['room']
  editable: boolean
  estimatedPowerW?: number
  bordered: boolean
}) {
  const content = room ? (
    <>
      <span className="text-fg-subtle">Room</span>
      <span className="font-medium text-fg tabular-nums">
        {formatFeet(room.widthFt)} × {formatFeet(room.lengthFt)} × {formatFeet(room.heightFt)}
      </span>
      <span className="text-fg-subtle tabular-nums max-sm:hidden">
        seats at {formatFeet(room.seatDistanceFt)}, {room.rows} {room.rows === 1 ? 'row' : 'rows'} of {room.seatsPerRow}
      </span>
    </>
  ) : (
    <span className="text-fg-muted">{editable && LIVE_ROUTES.planner ? 'Add your room to check screen size and placement' : 'No room set'}</span>
  )
  return (
    <div className={cn('flex items-center gap-3 px-4 py-2.5 text-sm/5', bordered && 'border-t border-border')}>
      <Ruler aria-hidden="true" className="size-4 shrink-0 text-fg-subtle" strokeWidth={1.75} />
      <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">{content}</span>
      {estimatedPowerW !== undefined && (
        <Tooltip align="end" content="A rough estimate at loud movie levels, from rated amp power and typical display and source draw. Real draw varies with volume and content.">
          <span
            tabIndex={0}
            className="shrink-0 rounded text-xs/5 text-fg-subtle tabular-nums underline decoration-fg-subtle/50 decoration-dotted underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-accent max-sm:hidden"
          >
            Approx. {formatNumber(Math.round(estimatedPowerW / 10) * 10, 0)} W at the wall
          </span>
        </Tooltip>
      )}
      {editable && LIVE_ROUTES.planner && (
        <NextLink
          href="/planner"
          className="inline-flex shrink-0 items-center gap-0.5 rounded text-sm/5 font-medium text-accent-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {room ? 'Edit room' : 'Plan my room'}
          <ChevronRight aria-hidden="true" className="size-4" strokeWidth={2} />
        </NextLink>
      )}
    </div>
  )
}
