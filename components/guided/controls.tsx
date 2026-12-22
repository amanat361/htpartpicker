'use client'

/** The budget builder's left column: every question on one panel, each with a default. */
import * as Headless from '@headlessui/react'
import { ChevronDown, X } from 'lucide-react'
import { useId, useMemo } from 'react'
import { layoutDescription, layoutLabel, type LeanProduct } from '@/components/build/model'
import { Button } from '@/components/catalyst/button'
import { Combobox, ComboboxDescription, ComboboxLabel, ComboboxOption } from '@/components/catalyst/combobox'
import { Field, Label } from '@/components/catalyst/fieldset'
import { Input } from '@/components/catalyst/input'
import { Listbox, ListboxDescription, ListboxLabel, ListboxOption } from '@/components/catalyst/listbox'
import { BUDGET_MAX, BUDGET_MIN, LAYOUT_CHOICES, ROOM_PRESETS, type RoomPresetKey } from '@/lib/guided/presets'
import type { GuidedAnswers, GuidedRoom, Priorities } from '@/lib/guided/types'
import { cn } from '@/lib/ui/cn'
import { formatPrice } from '@/lib/ui/format'
import type { BuilderState, RoomChoice } from './state'

const usd = (n: number) => formatPrice(n, 'whole') ?? ''
const ft = (n: number) => `${Number(n.toFixed(1))}`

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

function Segments<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  const id = useId()
  return (
    <div>
      <p id={id} className="text-sm/6 font-semibold text-fg">
        {label}
      </p>
      <div role="radiogroup" aria-labelledby={id} className="mt-2 grid auto-cols-fr grid-flow-col rounded-lg bg-fg/6 p-0.5">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              'h-9 rounded-md px-1 text-sm/5 font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent',
              value === o.value ? 'bg-panel text-fg shadow-card dark:bg-border-strong' : 'text-fg-muted hover:text-fg'
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

const EXACT_FIELDS = [
  { key: 'widthFt', label: 'Width' },
  { key: 'lengthFt', label: 'Length' },
  { key: 'heightFt', label: 'Ceiling' },
  { key: 'seatDistanceFt', label: 'Seat to screen' },
] as const

const USES: { key: keyof Priorities; label: string }[] = [
  { key: 'movies', label: 'Movies' },
  { key: 'gaming', label: 'Gaming' },
  { key: 'music', label: 'Music' },
  { key: 'tidy', label: 'Hidden speakers' },
]

export function Controls({
  state,
  buildRoom,
  roomError,
  catalog,
  onAnswers,
  onRoom,
  onExact,
}: {
  state: BuilderState
  buildRoom: GuidedRoom | null
  roomError: string | null
  catalog: LeanProduct[] | undefined
  onAnswers: (patch: Partial<GuidedAnswers>) => void
  onRoom: (choice: RoomChoice) => void
  onExact: (key: keyof BuilderState['exact'], value: string) => void
}) {
  const a = state.answers
  const position = positionOf(a.budget)
  const rooms: { value: RoomChoice; label: string }[] = [
    ...(buildRoom ? [{ value: 'build' as const, label: 'Mine' }] : []),
    ...(Object.keys(ROOM_PRESETS) as RoomPresetKey[]).map((k) => ({ value: k, label: ROOM_PRESETS[k].label })),
    { value: 'exact', label: 'Exact' },
  ]
  const owned = [a.owned.displayId, a.owned.receiverId].filter(Boolean).length
  return (
    <div className="space-y-7">
      <div>
        <label htmlFor="guided-budget" className="text-sm/6 font-semibold text-fg">
          Budget
        </label>
        <output htmlFor="guided-budget" className="mt-1 block text-4xl/none font-semibold tracking-[-0.03em] text-fg tabular-nums">
          {usd(a.budget)}
        </output>
        <input
          id="guided-budget"
          type="range"
          min={0}
          max={SLIDER_STEPS}
          step={1}
          value={position}
          onChange={(e) => onAnswers({ budget: budgetAt(Number(e.target.value)) })}
          aria-valuetext={usd(a.budget)}
          style={{ '--fill': `${position / 10}%` } as React.CSSProperties}
          className="range mt-3"
        />
      </div>

      <Segments
        label="Screen"
        value={a.display}
        options={[
          { value: 'recommend', label: 'Either' },
          { value: 'tv', label: 'TV' },
          { value: 'projector', label: 'Projector' },
        ]}
        onChange={(display) => onAnswers({ display })}
      />

      <div>
        <Segments label="Room" value={state.roomChoice} options={rooms} onChange={onRoom} />
        {state.roomChoice === 'exact' ? (
          <div className="mt-3">
            <div className="grid grid-cols-2 gap-3">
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
                    invalid={roomError !== null}
                    onChange={(e) => onExact(f.key, e.target.value)}
                    className="tabular-nums"
                  />
                </Field>
              ))}
            </div>
            {roomError && (
              <p role="alert" className="mt-2 text-sm/5 text-err">
                {roomError}
              </p>
            )}
          </div>
        ) : (
          <p className="mt-2 text-sm/5 text-fg-muted tabular-nums">
            {ft(a.room.widthFt)} × {ft(a.room.lengthFt)} ft, seat {ft(a.room.seatDistanceFt)} ft back
          </p>
        )}
      </div>

      <div>
        <p className="text-sm/6 font-semibold text-fg">Mostly for</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {USES.map((use) => {
            const on = a.priorities[use.key]
            return (
              <button
                key={use.key}
                type="button"
                aria-pressed={on}
                onClick={() => onAnswers({ priorities: { ...a.priorities, [use.key]: !on } })}
                className={cn(
                  'h-9 rounded-lg px-3 text-sm/5 font-medium ring-1 transition-colors duration-150 ring-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                  on ? 'bg-accent-soft text-accent-ink ring-accent' : 'bg-panel text-fg-muted ring-border-strong hover:text-fg'
                )}
              >
                {use.label}
              </button>
            )
          })}
        </div>
      </div>

      <Field>
        <Label>Speakers</Label>
        <Listbox value={a.layout} onChange={(layout: string) => onAnswers({ layout })} aria-label="Speakers" className="mt-2">
          <ListboxOption value="recommend">
            <ListboxLabel>Pick for me</ListboxLabel>
          </ListboxOption>
          {LAYOUT_CHOICES.map((l) => (
            <ListboxOption key={l} value={l}>
              <ListboxLabel>{layoutLabel(l)}</ListboxLabel>
              <ListboxDescription>{layoutDescription(l)}</ListboxDescription>
            </ListboxOption>
          ))}
        </Listbox>
      </Field>

      <Headless.Disclosure as="div" defaultOpen={owned > 0} className="border-t border-border pt-4">
        <Headless.DisclosureButton className="group flex w-full items-center justify-between rounded-md py-1 text-left text-sm/6 font-semibold text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
          Use gear I own
          <ChevronDown aria-hidden="true" className="size-4 text-fg-subtle transition-transform duration-150 group-data-open:rotate-180" />
        </Headless.DisclosureButton>
        <Headless.DisclosurePanel className="mt-3">
          <OwnedGear catalog={catalog} owned={a.owned} onChange={(next) => onAnswers({ owned: next })} />
        </Headless.DisclosurePanel>
      </Headless.Disclosure>
    </div>
  )
}

function OwnedGear({
  catalog,
  owned,
  onChange,
}: {
  catalog: LeanProduct[] | undefined
  owned: GuidedAnswers['owned']
  onChange: (owned: GuidedAnswers['owned']) => void
}) {
  const displays = useMemo(() => (catalog ?? []).filter((p) => p.category === 'tv' || p.category === 'projector'), [catalog])
  const receivers = useMemo(() => (catalog ?? []).filter((p) => p.category === 'receiver'), [catalog])
  const byId = (id: string | null) => (id ? (catalog?.find((p) => p._id === id) ?? null) : null)
  return (
    <div className="space-y-4">
      <Picker label="TV or projector" options={displays} value={byId(owned.displayId)} onChange={(p) => onChange({ ...owned, displayId: p?._id ?? null })} />
      <Picker label="Receiver" options={receivers} value={byId(owned.receiverId)} onChange={(p) => onChange({ ...owned, receiverId: p?._id ?? null })} />
    </div>
  )
}

function Picker({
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
          filter={(p, q) => !!p && q.toLowerCase().split(/\s+/).every((w) => `${p.brand} ${p.name} ${p.model}`.toLowerCase().includes(w))}
          placeholder="Search by name or model"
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
