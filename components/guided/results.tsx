'use client'

/**
 * The three plans side by side. Desktop: one flat grid, a row per slot so the
 * parts line up across Best value, Balanced and Stretch. Phones: a segmented
 * switch shows one plan at a time, with its total and "Use this build" pinned
 * to the bottom.
 */
import { CircleCheck, Info, Pencil, TriangleAlert } from 'lucide-react'
import NextLink from 'next/link'
import { useState } from 'react'
import { Button } from '@/components/catalyst/button'
import { ProductThumb } from '@/components/build/parts'
import { layoutLabel, type LeanProduct } from '@/components/build/model'
import { verdictOf } from '@/components/build/compat-panel'
import { Price } from '@/components/ui/price'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingRegion, Skeleton } from '@/components/ui/skeleton'
import { lineUnits, priceOf } from '@/lib/build/cost'
import { SLOTS, type Slot } from '@/lib/catalog/types'
import type { Issue } from '@/lib/compat/types'
import type { GuidedAnswers, GuidedResult, PlanKey, PlanLine, PlanOption } from '@/lib/guided/types'
import { formatPrice } from '@/lib/ui/format'
import { cn } from '@/lib/ui/cn'
import { budgetLabel, roomSummary } from './steps'

type Option = PlanOption<LeanProduct>
type Line = PlanLine<LeanProduct>

const SLOT_ORDER: Slot[] = ['display', 'screen', 'receiver', 'amplifier', 'soundbar', 'front', 'center', 'surround', 'rear', 'height', 'subwoofer', 'source']
const usd = (n: number) => formatPrice(n, 'whole') ?? ''

function priorityWords(a: GuidedAnswers): string[] {
  const p = a.priorities
  return [p.movies && 'Movies', p.gaming && 'Gaming', p.music && 'Music', p.tidy && 'Tidy'].filter((x): x is string => !!x)
}

export function ResultsHeader({ answers, onEdit }: { answers: GuidedAnswers; onEdit: () => void }) {
  const facts = [roomSummary(answers.room), ...priorityWords(answers)]
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-[1.75rem]/9 font-semibold tracking-[-0.025em] text-balance text-fg sm:text-4xl/11">
          Builds for <span className="tabular-nums">{budgetLabel(answers.budget)}</span>
        </h1>
        <p className="mt-1.5 text-sm/6 text-fg-muted">{facts.join(' · ')}</p>
      </div>
      <Button outline onClick={onEdit} className="shrink-0 self-start sm:self-auto">
        <Pencil data-slot="icon" />
        Edit answers
      </Button>
    </div>
  )
}

export function Results({
  result,
  answers,
  busy,
  onUse,
  onEdit,
}: {
  result: GuidedResult<LeanProduct>
  answers: GuidedAnswers
  busy: PlanKey | null
  onUse: (o: Option) => void
  onEdit: () => void
}) {
  const [shown, setShown] = useState<PlanKey>('balanced')
  if (result.options.length === 0) {
    return (
      <EmptyState
        icon={TriangleAlert}
        title="No build fits these answers"
        description="Raise the budget, or let us pick the display and layout."
        action={<Button onClick={onEdit}>Edit answers</Button>}
        className="mt-6 rounded-xl border border-border bg-panel shadow-card"
      />
    )
  }
  const options = result.options
  const current = options.find((o) => o.key === shown) ?? options[0]!
  const slots = SLOT_ORDER.filter((s) => options.some((o) => o.lines.some((l) => l.slot === s)))

  return (
    <>
      {result.floor !== null && (
        <p className="mt-6 flex items-start gap-2.5 rounded-lg bg-info-soft px-3.5 py-2.5 text-sm/6 text-fg">
          <Info aria-hidden="true" className="mt-1 size-4 shrink-0 text-info" strokeWidth={2} />
          <span>
            These answers start at <span className="font-medium tabular-nums">{usd(result.floor)}</span>, above the{' '}
            <span className="tabular-nums">{budgetLabel(answers.budget)}</span> budget. The cheaper plans sit at that floor.
          </span>
        </p>
      )}

      {/* Desktop: aligned compare grid */}
      <div className="mt-8 hidden grid-cols-[8.5rem_repeat(3,minmax(0,1fr))] gap-x-8 lg:grid">
        <div />
        {options.map((o) => (
          <OptionHead key={o.key} option={o} busy={busy} onUse={onUse} />
        ))}
        {slots.map((slot) => (
          <Row key={slot} label={SLOTS[slot].label}>
            {options.map((o) => (
              <Cell key={o.key} lines={o.lines.filter((l) => l.slot === slot)} />
            ))}
          </Row>
        ))}
        <Row label="To check">
          {options.map((o) => (
            <IssueList key={o.key} option={o} />
          ))}
        </Row>
      </div>

      {/* Phones and tablets: one plan at a time */}
      <div className="mt-6 pb-24 lg:hidden">
        <div role="tablist" aria-label="Plans" className="grid grid-cols-3 gap-0.5 rounded-xl border border-border bg-panel p-1 shadow-card">
          {options.map((o) => {
            const active = o.key === current.key
            return (
              <button
                key={o.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setShown(o.key)}
                className={cn(
                  'flex flex-col items-start rounded-lg px-2.5 py-1.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent',
                  active ? 'bg-accent-soft ring-1 ring-accent ring-inset' : 'hover:bg-raised'
                )}
              >
                <span className={cn('text-xs/5 font-medium', active ? 'text-accent-ink' : 'text-fg-muted')}>{o.label}</span>
                <Price value={o.total} style="whole" className="text-base/6 font-semibold text-fg" />
              </button>
            )
          })}
        </div>
        <div role="tabpanel" aria-label={current.label} className="mt-5">
          <PlanFacts option={current} />
          <div className="mt-4">
            {SLOT_ORDER.filter((s) => current.lines.some((l) => l.slot === s)).map((slot) => (
              <div key={slot} className="border-t border-border py-3.5">
                <p className="mb-2 text-xs/5 font-medium text-fg-subtle">{SLOTS[slot].label}</p>
                <Cell lines={current.lines.filter((l) => l.slot === slot)} />
              </div>
            ))}
            <div className="border-t border-border py-3.5">
              <p className="mb-2 text-xs/5 font-medium text-fg-subtle">To check</p>
              <IssueList option={current} />
            </div>
          </div>
        </div>
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border-strong bg-panel/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
          <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-4">
            <div className="min-w-0 flex-1">
              <Price value={current.total} style="whole" className="block text-xl/7 font-semibold text-fg" />
              <span className="block truncate text-xs/4 text-fg-muted">{current.label}</span>
            </div>
            <Button onClick={() => onUse(current)} disabled={busy !== null}>
              {busy === current.key ? 'Creating build' : 'Use this build'}
            </Button>
          </div>
        </div>
      </div>
    </>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <div className="border-t border-border py-4 text-sm/5 font-medium text-fg-muted">{label}</div>
      {children}
    </>
  )
}

function PlanFacts({ option }: { option: Option }) {
  const verdict = verdictOf(option.issues)
  return (
    <div>
      <div className="flex items-baseline gap-2">
        <Price value={option.total} style="whole" className="text-3xl/9 font-semibold tracking-[-0.02em] text-fg" />
        <span className="text-sm/5 text-fg-subtle tabular-nums">of {usd(option.target)}</span>
      </div>
      <p className="mt-1 text-sm/6 text-fg-muted">
        <span className="tabular-nums">{layoutLabel(option.layout)}</span> · {option.displayKind === 'tv' ? 'TV' : 'Projector'} ·{' '}
        <span className={cn(verdict.severity === 'warning' ? 'text-warn' : 'text-fg-muted')}>{verdict.text}</span>
      </p>
    </div>
  )
}

function OptionHead({ option, busy, onUse }: { option: Option; busy: PlanKey | null; onUse: (o: Option) => void }) {
  const primary = option.key === 'balanced'
  return (
    <div className="pb-5">
      <h2 className="flex items-baseline gap-2 text-base/6 font-semibold text-fg">
        {option.label}
        {primary && <span className="text-xs/5 font-medium text-accent-ink">Our pick</span>}
      </h2>
      <div className="mt-1">
        <PlanFacts option={option} />
      </div>
      <div className="mt-4">
        {primary ? (
          <Button onClick={() => onUse(option)} disabled={busy !== null}>
            {busy === option.key ? 'Creating build' : 'Use this build'}
          </Button>
        ) : (
          <Button outline onClick={() => onUse(option)} disabled={busy !== null}>
            {busy === option.key ? 'Creating build' : 'Use this build'}
          </Button>
        )}
      </div>
    </div>
  )
}

function qtyText(line: Line): string | null {
  const units = lineUnits(line)
  const unit = priceOf(line.product)
  if (line.product.category === 'speaker') {
    const pair = line.product.specs.soldAs === 'pair'
    if (pair) return `${line.qty} ${line.qty === 1 ? 'speaker' : 'speakers'}, ${units} ${units === 1 ? 'pair' : 'pairs'}${units > 1 && unit ? ` at ${usd(unit)}` : ''}`
    return line.qty > 1 ? `${line.qty} speakers${unit ? ` at ${usd(unit)}` : ''}` : null
  }
  return units > 1 ? `${units} at ${unit ? usd(unit) : ''}` : null
}

function Cell({ lines }: { lines: Line[] }) {
  if (lines.length === 0) {
    return <div className="border-t border-border py-4 text-sm/5 text-fg-subtle max-lg:border-0 max-lg:py-0">Not in this plan</div>
  }
  return (
    <div className="space-y-4 border-t border-border py-4 max-lg:border-0 max-lg:py-0">
      {lines.map((line) => {
        const qty = qtyText(line)
        return (
          <div key={line.product._id} className="flex items-start gap-3">
            <ProductThumb product={line.product} className="mt-0.5 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <NextLink
                  href={`/product/${line.product.slug}`}
                  className="min-w-0 text-sm/5 font-medium text-pretty text-fg hover:underline"
                >
                  {line.product.name}
                </NextLink>
                {line.owned ? (
                  <span className="shrink-0 text-sm/5 font-medium text-ok">Owned, $0</span>
                ) : (
                  <Price value={line.cost} style="whole" className="shrink-0 text-sm/5 font-medium text-fg" />
                )}
              </div>
              {qty && <p className="text-xs/5 text-fg-subtle tabular-nums">{qty}</p>}
              {line.why.length > 0 && (
                <ul className="mt-1.5 space-y-0.5 text-xs/5 text-fg-muted">
                  {line.why.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

const ICON: Record<'warning' | 'note', { icon: typeof Info; tone: string }> = {
  warning: { icon: TriangleAlert, tone: 'text-warn' },
  note: { icon: Info, tone: 'text-info' },
}

function IssueList({ option }: { option: Option }) {
  const items: { key: string; severity: 'warning' | 'note'; title: string; detail?: string }[] = [
    ...option.notes.map((n, i) => ({ key: `n${i}`, severity: 'note' as const, title: n })),
    ...option.issues.map((i: Issue) => ({
      key: i.id,
      severity: i.severity === 'warning' ? ('warning' as const) : ('note' as const),
      title: i.title,
      detail: i.detail,
    })),
  ]
  if (items.length === 0) {
    return (
      <div className="flex items-center gap-2 border-t border-border py-4 text-sm/5 text-fg-muted max-lg:border-0 max-lg:py-0">
        <CircleCheck aria-hidden="true" className="size-4 shrink-0 text-ok" strokeWidth={2} />
        No problems found
      </div>
    )
  }
  return (
    <ul className="space-y-3 border-t border-border py-4 max-lg:border-0 max-lg:py-0">
      {items.map((it) => {
        const I = ICON[it.severity]
        return (
          <li key={it.key} className="flex items-start gap-2">
            <I.icon aria-hidden="true" className={cn('mt-0.5 size-4 shrink-0', I.tone)} strokeWidth={2} />
            <div className="min-w-0">
              <p className="text-sm/5 text-fg">{it.title}</p>
              {it.detail && <p className="mt-0.5 text-xs/5 text-pretty text-fg-muted">{it.detail}</p>}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** Mirrors the compare grid so nothing jumps when the plans land. */
export function ResultsSkeleton() {
  const rows = ['display', 'receiver', 'front', 'center', 'surround', 'subwoofer'] as const
  return (
    <LoadingRegion label="Building your plans">
      <div className="mt-8 hidden grid-cols-[8.5rem_repeat(3,minmax(0,1fr))] gap-x-8 lg:grid">
        <div />
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-2 pb-5">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-9 w-32" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="mt-4 h-9 w-32" />
          </div>
        ))}
        {rows.map((s) => (
          <Row key={s} label={SLOTS[s].label}>
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex gap-3 border-t border-border py-4">
                <Skeleton className="size-10 shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-4/5" />
                  <Skeleton className="h-3 w-3/5" />
                </div>
              </div>
            ))}
          </Row>
        ))}
      </div>
      <div className="mt-6 lg:hidden">
        <div className="grid grid-cols-3 gap-1.5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14 rounded-lg" />
          ))}
        </div>
        <Skeleton className="mt-5 h-9 w-40" />
        {rows.map((s) => (
          <div key={s} className="flex gap-3 border-t border-border py-3.5">
            <Skeleton className="size-10 shrink-0" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="h-3 w-2/5" />
            </div>
          </div>
        ))}
      </div>
    </LoadingRegion>
  )
}
