'use client'

/** The six wizard steps. Each renders its question's controls; the shell owns the heading and buttons. */
import { AudioLines, Clapperboard, Compass, EyeOff, Gamepad2, Music, Projector, Ruler, Tv, X } from 'lucide-react'
import { useMemo } from 'react'
import { Button } from '@/components/catalyst/button'
import { Combobox, ComboboxDescription, ComboboxLabel, ComboboxOption } from '@/components/catalyst/combobox'
import { Field, Label } from '@/components/catalyst/fieldset'
import { Input } from '@/components/catalyst/input'
import { Skeleton } from '@/components/ui/skeleton'
import { layoutDescription, layoutLabel, type LeanProduct } from '@/components/build/model'
import { parseLayout } from '@/lib/catalog/layout'
import {
  BUDGET_MAX,
  BUDGET_MIN,
  BUDGET_PRESETS,
  LAYOUT_CHOICES,
  PLAN_SHARES,
  ROOM_PRESETS,
  heightsFit,
  recommendDisplay,
  recommendLayout,
  rearsFit,
  type RoomPresetKey,
} from '@/lib/guided/presets'
import type { GuidedAnswers, GuidedRoom, Priorities } from '@/lib/guided/types'
import { formatPrice } from '@/lib/ui/format'
import { cn } from '@/lib/ui/cn'
import { ChoiceList, ChoiceRow } from './choice-list'
import type { RoomChoice, WizardState } from './state'

const usd = (n: number) => formatPrice(n, 'whole') ?? ''
const ft = (n: number) => `${Number(n.toFixed(1))}`

export function roomSummary(room: GuidedRoom): string {
  return `${ft(room.widthFt)} × ${ft(room.lengthFt)} ft, seat ${ft(room.seatDistanceFt)} ft back`
}

// ---------------------------------------------------------------------------
// 1. Budget
// ---------------------------------------------------------------------------

const SLIDER_STEPS = 1000
const LOG_SPAN = Math.log(BUDGET_MAX / BUDGET_MIN)

/** Slider position to dollars on a log scale, so $1,500 and $25,000 both get room. */
function budgetAt(pos: number): number {
  const raw = BUDGET_MIN * Math.exp((pos / SLIDER_STEPS) * LOG_SPAN)
  const step = raw < 5000 ? 100 : raw < 15000 ? 250 : 500
  return Math.min(BUDGET_MAX, Math.max(BUDGET_MIN, Math.round(raw / step) * step))
}

function positionOf(budget: number): number {
  return Math.round((Math.log(budget / BUDGET_MIN) / LOG_SPAN) * SLIDER_STEPS)
}

export function budgetLabel(budget: number): string {
  return budget === 25000 ? '$25,000+' : usd(budget)
}

export function BudgetStep({ budget, onChange }: { budget: number; onChange: (budget: number) => void }) {
  return (
    <div>
      <output htmlFor="guided-budget" className="block text-5xl/none font-semibold tracking-[-0.03em] text-fg tabular-nums sm:text-6xl/none">
        {budgetLabel(budget)}
      </output>
      <p className="mt-3 text-sm/6 text-fg-muted tabular-nums">
        Builds at {PLAN_SHARES.map((s) => usd(Math.round(budget * s.share))).join(', ').replace(/, ([^,]*)$/, ' and $1')}
      </p>
      <input
        id="guided-budget"
        type="range"
        min={0}
        max={SLIDER_STEPS}
        step={1}
        value={positionOf(budget)}
        onChange={(e) => onChange(budgetAt(Number(e.target.value)))}
        aria-label="Budget"
        aria-valuetext={budgetLabel(budget)}
        className="mt-6 h-2 w-full cursor-pointer [accent-color:var(--color-accent)]"
      />
      <div className="mt-1 flex justify-between text-xs/5 text-fg-subtle tabular-nums">
        <span>{usd(BUDGET_MIN)}</span>
        <span>{usd(BUDGET_MAX)}</span>
      </div>
      <div role="group" aria-label="Budget presets" className="mt-8 grid grid-cols-5 gap-0.5 rounded-xl border border-border bg-panel p-1 shadow-card">
        {BUDGET_PRESETS.map((p) => {
          const active = budget === p.value
          return (
            <button
              key={p.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(p.value)}
              className={cn(
                'h-10 rounded-lg px-1 text-[13px]/5 font-medium tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent sm:h-9 sm:text-sm/5',
                active ? 'bg-accent text-accent-fg shadow-card' : 'text-fg-muted hover:bg-raised hover:text-fg'
              )}
            >
              {p.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 2. Room
// ---------------------------------------------------------------------------

const EXACT_FIELDS = [
  { key: 'widthFt', label: 'Width' },
  { key: 'lengthFt', label: 'Length' },
  { key: 'heightFt', label: 'Ceiling' },
  { key: 'seatDistanceFt', label: 'Seat to screen' },
] as const

export function RoomStep({
  state,
  buildRoom,
  error,
  onChoose,
  onExact,
}: {
  state: WizardState
  buildRoom: GuidedRoom | null
  error: string | null
  onChoose: (choice: RoomChoice) => void
  onExact: (key: keyof WizardState['exact'], value: string) => void
}) {
  const presets = Object.entries(ROOM_PRESETS) as [RoomPresetKey, (typeof ROOM_PRESETS)[RoomPresetKey]][]
  return (
    <ChoiceList label="Room size">
      {buildRoom && (
        <ChoiceRow
          type="radio"
          name="room"
          checked={state.roomChoice === 'build'}
          onChange={() => onChoose('build')}
          title="My build’s room"
          description={roomSummary(buildRoom)}
        />
      )}
      {presets.map(([key, preset]) => (
        <ChoiceRow
          key={key}
          type="radio"
          name="room"
          checked={state.roomChoice === key}
          onChange={() => onChoose(key)}
          title={preset.label}
          description={roomSummary(preset.room)}
        />
      ))}
      <ChoiceRow
        type="radio"
        name="room"
        checked={state.roomChoice === 'exact'}
        onChange={() => onChoose('exact')}
        icon={Ruler}
        title="Exact size"
        description="Enter your room in feet"
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {EXACT_FIELDS.map((f) => (
            <Field key={f.key}>
              <Label className="whitespace-nowrap">
                {f.label} <span className="text-fg-subtle">ft</span>
              </Label>
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                step={0.5}
                value={state.exact[f.key]}
                invalid={error !== null}
                onChange={(e) => onExact(f.key, e.target.value)}
                className="tabular-nums"
              />
            </Field>
          ))}
        </div>
        {error && (
          <p role="alert" className="mt-2 text-sm/5 text-err">
            {error}
          </p>
        )}
      </ChoiceRow>
    </ChoiceList>
  )
}

// ---------------------------------------------------------------------------
// 3. Display
// ---------------------------------------------------------------------------

export function DisplayStep({ answers, onChange }: { answers: GuidedAnswers; onChange: (d: GuidedAnswers['display']) => void }) {
  const pick = recommendDisplay(answers.budget, answers.room, answers.priorities)
  return (
    <ChoiceList label="Display">
      <ChoiceRow
        type="radio"
        name="display"
        checked={answers.display === 'recommend'}
        onChange={() => onChange('recommend')}
        icon={Compass}
        title="Pick for me"
        description={`A ${pick === 'tv' ? 'TV' : 'projector and screen'} for ${budgetLabel(answers.budget)} in this room`}
      />
      <ChoiceRow
        type="radio"
        name="display"
        checked={answers.display === 'tv'}
        onChange={() => onChange('tv')}
        icon={Tv}
        title="TV"
        description="Bright in any room, nothing to install"
      />
      <ChoiceRow
        type="radio"
        name="display"
        checked={answers.display === 'projector'}
        onChange={() => onChange('projector')}
        icon={Projector}
        title="Projector and screen"
        description="The biggest picture, best with the lights down"
      />
    </ChoiceList>
  )
}

// ---------------------------------------------------------------------------
// 4. Layout
// ---------------------------------------------------------------------------

function roomCaveat(layout: string, room: GuidedRoom): string | null {
  const p = parseLayout(layout)
  if (!p) return null
  if (p.bed >= 7 && !rearsFit(room)) return 'Rears need room behind the seats'
  if (p.heights > 0 && !heightsFit(room)) return 'Heights want a 7.5 ft ceiling'
  return null
}

export function LayoutStep({ answers, onChange }: { answers: GuidedAnswers; onChange: (l: string) => void }) {
  const rec = recommendLayout(answers.budget, answers.room, answers.priorities)
  return (
    <ChoiceList label="Speaker layout">
      <ChoiceRow
        type="radio"
        name="layout"
        checked={answers.layout === 'recommend'}
        onChange={() => onChange('recommend')}
        icon={Compass}
        title={`Pick for me: ${layoutLabel(rec)}`}
        description={layoutDescription(rec)}
      />
      {LAYOUT_CHOICES.map((l) => {
        const caveat = roomCaveat(l, answers.room)
        return (
          <ChoiceRow
            key={l}
            type="radio"
            name="layout"
            checked={answers.layout === l}
            onChange={() => onChange(l)}
            title={<span className="tabular-nums">{layoutLabel(l)}</span>}
            description={
              caveat ? (
                <>
                  {layoutDescription(l)}. <span className="text-warn">{caveat}.</span>
                </>
              ) : (
                layoutDescription(l)
              )
            }
          />
        )
      })}
    </ChoiceList>
  )
}

// ---------------------------------------------------------------------------
// 5. Priorities
// ---------------------------------------------------------------------------

const PRIORITY_ROWS: { key: keyof Priorities; icon: typeof Clapperboard; title: string; description: string }[] = [
  { key: 'movies', icon: Clapperboard, title: 'Movies', description: 'A bigger picture and more bass' },
  { key: 'gaming', icon: Gamepad2, title: 'Gaming', description: '4K at 120 Hz through HDMI 2.1 end to end' },
  { key: 'music', icon: Music, title: 'Music', description: 'Towers up front, tight bass' },
  { key: 'tidy', icon: EyeOff, title: 'Keep it tidy', description: 'A soundbar, or in-ceiling speakers where they fit' },
]

export function PrioritiesStep({ priorities, onChange }: { priorities: Priorities; onChange: (p: Priorities) => void }) {
  return (
    <ChoiceList label="Priorities">
      {PRIORITY_ROWS.map((r) => (
        <ChoiceRow
          key={r.key}
          type="checkbox"
          name={`priority-${r.key}`}
          checked={priorities[r.key]}
          onChange={(checked) => onChange({ ...priorities, [r.key]: checked })}
          icon={r.icon}
          title={r.title}
          description={r.description}
        />
      ))}
    </ChoiceList>
  )
}

// ---------------------------------------------------------------------------
// 6. Gear they own
// ---------------------------------------------------------------------------

function ProductPicker({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: LeanProduct[]
  value: LeanProduct | null
  onChange: (p: LeanProduct | null) => void
}) {
  return (
    <Field>
      <Label>{label}</Label>
      <div className="mt-2 flex items-center gap-2">
        <Combobox<LeanProduct | null>
          aria-label={label}
          options={options}
          value={value}
          onChange={(p) => onChange(p)}
          displayValue={(p) => p?.name}
          filter={(p, q) => !!p && `${p.brand} ${p.name} ${p.model}`.toLowerCase().includes(q.toLowerCase())}
          placeholder="Search, or leave empty to buy new"
          className="min-w-0 flex-1"
        >
          {(p) => (
            <ComboboxOption value={p}>
              <ComboboxLabel>{p.name}</ComboboxLabel>
              <ComboboxDescription>{p.model}</ComboboxDescription>
            </ComboboxOption>
          )}
        </Combobox>
        {value && (
          <Button plain aria-label={`Clear ${label.toLowerCase()}`} onClick={() => onChange(null)}>
            <X data-slot="icon" />
          </Button>
        )}
      </div>
    </Field>
  )
}

export function OwnedStep({
  answers,
  catalog,
  buildDisplay,
  buildReceiver,
  onChange,
}: {
  answers: GuidedAnswers
  catalog: LeanProduct[] | undefined
  buildDisplay: LeanProduct | null
  buildReceiver: LeanProduct | null
  onChange: (owned: GuidedAnswers['owned']) => void
}) {
  const displays = useMemo(() => (catalog ?? []).filter((p) => p.category === 'tv' || p.category === 'projector'), [catalog])
  const receivers = useMemo(() => (catalog ?? []).filter((p) => p.category === 'receiver'), [catalog])
  if (!catalog) {
    return (
      <div className="space-y-6" aria-hidden="true">
        {[0, 1].map((i) => (
          <div key={i}>
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-3 h-9 w-full rounded-lg" />
          </div>
        ))}
      </div>
    )
  }
  const byId = (id: string | null) => (id ? (catalog.find((p) => p._id === id) ?? null) : null)
  const fromBuild = [
    buildDisplay && { product: buildDisplay, key: 'displayId' as const, label: 'Display', icon: buildDisplay.category === 'projector' ? Projector : Tv },
    buildReceiver && { product: buildReceiver, key: 'receiverId' as const, label: 'Receiver', icon: AudioLines },
  ].filter((x): x is NonNullable<typeof x> => !!x)
  return (
    <div className="space-y-8">
      {fromBuild.length > 0 && (
        <div>
          <p className="mb-3 text-sm/6 font-semibold text-fg">In your build</p>
          <ChoiceList label="Keep parts from your build">
            {fromBuild.map((b) => (
              <ChoiceRow
                key={b.key}
                type="checkbox"
                name={`keep-${b.key}`}
                checked={answers.owned[b.key] === b.product._id}
                onChange={(on) => onChange({ ...answers.owned, [b.key]: on ? b.product._id : null })}
                icon={b.icon}
                title={b.product.name}
                description={`${b.label}, I already own it`}
              />
            ))}
          </ChoiceList>
        </div>
      )}
      <div className="space-y-6">
        {fromBuild.length > 0 && <p className="-mb-3 text-sm/6 font-semibold text-fg">Something else</p>}
        <ProductPicker
          label="Display"
          options={displays}
          value={byId(answers.owned.displayId)}
          onChange={(p) => onChange({ ...answers.owned, displayId: p?._id ?? null })}
        />
        <ProductPicker
          label="Receiver"
          options={receivers}
          value={byId(answers.owned.receiverId)}
          onChange={(p) => onChange({ ...answers.owned, receiverId: p?._id ?? null })}
        />
      </div>
    </div>
  )
}
