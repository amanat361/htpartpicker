'use client'

/**
 * /planner: measure the room, get the screen size, projector throw, a to-scale
 * top and side view with every speaker at Dolby's angles, and save the room to
 * the current build.
 *
 * Inputs start from (in order): defaults, this viewer's last inputs
 * (localStorage), then the current build (its saved room, layout and display),
 * which wins because it is what the rest of the site checks against.
 */
import { useMutation, useQuery } from 'convex/react'
import { CircleCheck } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/catalyst/button'
import { Listbox, ListboxDescription, ListboxLabel, ListboxOption } from '@/components/catalyst/listbox'
import { BuildToastPortal, errorMessage, showBuildToast } from '@/components/build/build-toast'
import { layoutDescription, type BuildWithLines } from '@/components/build/model'
import { LoadingRegion, Skeleton } from '@/components/ui/skeleton'
import { api } from '@/convex/_generated/api'
import { useCurrentBuild } from '@/hooks/useCurrentBuild'
import {
  DEFAULT_STATE,
  LIMITS,
  PLANNER_LAYOUTS,
  STORAGE_KEY,
  fromSavedRoom,
  isValid,
  parseStored,
  plannerLayoutFor,
  sameRoom,
  toSavedRoom,
  validate,
  type DisplayType,
  type PlannerState,
} from '@/lib/planner/state'
import { computePlan, type PlanProjector } from '@/lib/planner/plan'
import { SIZE_MAX_IN, SIZE_MIN_IN, clampSize, defaultSize, displayAdvice } from '@/lib/planner/screen'
import type { UnitSystem } from '@/lib/planner/units'
import { CountField, LengthField, Segmented, SizeField } from './controls'
import { Findings, Panel, SizePanel, SpeakerTable, SubPanel, ThrowPanel, findingsFor } from './results'
import { SideView } from './side-view'
import { TopView } from './top-view'

// ---------------------------------------------------------------------------
// What the build already says
// ---------------------------------------------------------------------------

type BuildFacts = {
  displayType?: DisplayType
  displayName?: string
  /** TV size or screen diagonal, inches. */
  sizeIn?: number
  aspect?: string
  projector?: PlanProjector
}

const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined)

function factsOf(build: BuildWithLines | null | undefined): BuildFacts {
  if (!build) return {}
  const facts: BuildFacts = {}
  const display = build.lines.find((l) => l.slot === 'display')?.product
  const screen = build.lines.find((l) => l.slot === 'screen')?.product
  if (display?.category === 'tv') {
    facts.displayType = 'tv'
    facts.displayName = display.name
    facts.sizeIn = num(display.specs.sizeIn)
  } else if (display?.category === 'projector') {
    facts.displayType = 'projector'
    facts.displayName = display.name
    const tMin = num(display.specs.throwRatioMin)
    const tMax = num(display.specs.throwRatioMax) ?? tMin
    if (tMin !== undefined && tMax !== undefined) {
      facts.projector = { name: display.name, throwRatioMin: tMin, throwRatioMax: tMax, ust: display.specs.ust === true }
    }
  }
  if (screen && facts.displayType !== 'tv') {
    facts.sizeIn = num(screen.specs.diagonalIn)
    if (typeof screen.specs.aspect === 'string') facts.aspect = screen.specs.aspect
    if (!facts.displayType) facts.displayType = 'projector'
  }
  return facts
}

function initialState(build: BuildWithLines | null, stored: Partial<PlannerState> | null): PlannerState {
  const s: PlannerState = { ...DEFAULT_STATE, ...stored }
  if (!stored?.sizeIn) s.sizeIn = defaultSize(s.seatDistanceFt)
  // Past about 100 in only a projector makes sense, so a first visit that lands there starts on one
  // rather than offering TVs that don't exist.
  if (!stored?.displayType && displayAdvice(s.sizeIn).suits === 'projector') s.displayType = 'projector'
  if (build) {
    if (build.room) Object.assign(s, fromSavedRoom(build.room))
    s.layout = plannerLayoutFor(build.layout)
    const f = factsOf(build)
    if (f.displayType) s.displayType = f.displayType
    if (f.sizeIn) s.sizeIn = clampSize(f.sizeIn)
  }
  return s
}

function readStored(): Partial<PlannerState> | null {
  try {
    return parseStored(window.localStorage.getItem(STORAGE_KEY))
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export function RoomPlanner() {
  const current = useCurrentBuild()
  const [state, setState] = useState<PlannerState | null>(null)

  useEffect(() => {
    if (state !== null || current.build === undefined) return
    setState(initialState(current.build, readStored()))
  }, [state, current.build])

  // Remember the last inputs for this viewer.
  useEffect(() => {
    if (state === null) return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Storage blocked: inputs last for this page view.
    }
  }, [state])

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-16 sm:px-6 sm:pt-10 lg:px-8">
      <h1 className="text-[1.75rem]/9 font-semibold tracking-[-0.025em] text-fg sm:text-4xl/11">Plan your room</h1>
      <p className="mt-2 max-w-2xl text-base/7 text-pretty text-fg-muted">
        Enter your room to size the screen and place every speaker. Save it to your build to check parts against it.
      </p>
      {state === null ? <PlannerSkeleton /> : <Planner state={state} setState={setState} build={current.build ?? null} current={current} />}
      <BuildToastPortal />
    </div>
  )
}

function Planner({
  state,
  setState,
  build,
  current,
}: {
  state: PlannerState
  setState: React.Dispatch<React.SetStateAction<PlannerState | null>>
  build: BuildWithLines | null
  current: ReturnType<typeof useCurrentBuild>
}) {
  const set = useCallback(
    <K extends keyof PlannerState>(key: K, value: PlannerState[K]) => setState((s) => (s ? { ...s, [key]: value } : s)),
    [setState]
  )
  const errors = validate(state)
  const valid = isValid(state)

  // Draw the last room that made sense while a field is mid-edit.
  const lastValid = useRef(state)
  if (valid) lastValid.current = state
  const drawn = lastValid.current

  const facts = useMemo(() => factsOf(build), [build])
  const aspect = drawn.displayType === 'projector' && facts.aspect ? facts.aspect : '16:9'
  const plan = useMemo(
    () => computePlan(drawn, { aspect, projector: facts.projector ?? null }),
    [drawn, aspect, facts.projector]
  )
  const findings = useMemo(() => findingsFor(plan, state.units, drawn.seatsPerRow), [plan, state.units, drawn.seatsPerRow])

  // Catalog counts for the "find" links.
  const tvs = useQuery(api.products.listByCategory, drawn.displayType === 'tv' ? { category: 'tv' } : 'skip')
  const projectors = useQuery(api.products.listByCategory, drawn.displayType === 'projector' ? { category: 'projector' } : 'skip')
  const tvCount = useMemo(() => {
    if (!tvs) return undefined
    const lo = Math.floor(plan.size.smpteIn)
    const hi = Math.ceil(plan.size.immersiveIn)
    return tvs.filter((p) => typeof p.specs.sizeIn === 'number' && p.specs.sizeIn >= lo && p.specs.sizeIn <= hi).length
  }, [tvs, plan.size.smpteIn, plan.size.immersiveIn])
  const fitCount = useMemo(() => {
    if (!projectors) return undefined
    const max = Math.floor(plan.throw.maxRatio * 100) / 100
    const fit = projectors.filter((p) => typeof p.specs.throwRatioMin === 'number' && p.specs.throwRatioMin <= max).length
    return { fit, total: projectors.length }
  }, [projectors, plan.throw.maxRatio])

  return (
    <div className="mt-8 grid gap-8 lg:mt-10 lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start lg:gap-10 xl:grid-cols-[24rem_minmax(0,1fr)]">
      <Inputs state={state} set={set} errors={errors} valid={valid} facts={facts} build={build} current={current} />

      <div className="min-w-0 space-y-6">
        <Findings findings={findings} />

        <Panel title="Top view" aside={<span className="text-xs/5 text-fg-subtle tabular-nums">{drawn.layout}</span>}>
          <TopView plan={plan} units={state.units} displayType={drawn.displayType} />
          <Legend hasHeights={plan.speakers.speakers.some((s) => s.overhead)} hasSubs={plan.subs.subs.length > 0} />
        </Panel>

        <div className="grid gap-6 xl:grid-cols-2 xl:items-start">
          <SizePanel plan={plan} units={state.units} displayType={drawn.displayType} tvCount={tvCount} />
          {drawn.displayType === 'projector' ? (
            <ThrowPanel plan={plan} units={state.units} fitCount={fitCount} />
          ) : (
            <SubPanel plan={plan} />
          )}
        </div>

        <Panel title="Side view">
          <SideView plan={plan} units={state.units} displayType={drawn.displayType} />
        </Panel>

        <SpeakerTable plan={plan} units={state.units} />

        {drawn.displayType === 'projector' && <SubPanel plan={plan} />}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

const UNIT_OPTIONS = [
  { value: 'imperial', label: 'ft / in' },
  { value: 'metric', label: 'm' },
] as const satisfies readonly { value: UnitSystem; label: string }[]

const WALL_OPTIONS = [
  { value: 'short', label: 'Short wall' },
  { value: 'long', label: 'Long wall' },
] as const

const DISPLAY_OPTIONS = [
  { value: 'tv', label: 'TV' },
  { value: 'projector', label: 'Projector' },
] as const

function Inputs({
  state,
  set,
  errors,
  valid,
  facts,
  build,
  current,
}: {
  state: PlannerState
  set: <K extends keyof PlannerState>(key: K, value: PlannerState[K]) => void
  errors: ReturnType<typeof validate>
  valid: boolean
  facts: BuildFacts
  build: BuildWithLines | null
  current: ReturnType<typeof useCurrentBuild>
}) {
  const u = state.units
  const layouts = PLANNER_LAYOUTS.includes(state.layout) ? PLANNER_LAYOUTS : [state.layout, ...PLANNER_LAYOUTS]
  const buildSize = facts.sizeIn !== undefined && facts.displayType === state.displayType ? Math.round(facts.sizeIn) : undefined

  return (
    <section aria-label="Your room" className="rounded-xl border border-border bg-panel shadow-card lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
        <h2 className="text-sm/6 font-semibold text-fg">Your room</h2>
        <Segmented label="Units" hideLabel value={u} onChange={(v) => set('units', v)} options={UNIT_OPTIONS} className="w-32" />
      </div>

      <div key={u} className="space-y-5 px-4 py-5 sm:px-5">
        <div className="grid grid-cols-2 gap-3">
          <LengthField label="Width" valueFt={state.widthFt} onChange={(v) => set('widthFt', v)} units={u} error={errors.widthFt} />
          <LengthField label="Length" valueFt={state.lengthFt} onChange={(v) => set('lengthFt', v)} units={u} error={errors.lengthFt} />
        </div>
        <LengthField label="Ceiling height" valueFt={state.heightFt} onChange={(v) => set('heightFt', v)} units={u} error={errors.heightFt} />
        <Segmented label="Display on the" value={state.displayWall} onChange={(v) => set('displayWall', v)} options={WALL_OPTIONS} />
        <LengthField
          label="Main seat to display wall"
          valueFt={state.seatDistanceFt}
          onChange={(v) => set('seatDistanceFt', v)}
          units={u}
          error={errors.seatDistanceFt}
          hint="Measure to where your head is."
        />
        <div className="grid grid-cols-2 gap-3">
          <CountField label="Rows" value={state.rows} onChange={(v) => set('rows', v)} min={LIMITS.rows.min} max={LIMITS.rows.max} error={errors.rows} />
          <CountField
            label="Seats per row"
            value={state.seatsPerRow}
            onChange={(v) => set('seatsPerRow', v)}
            min={LIMITS.seatsPerRow.min}
            max={LIMITS.seatsPerRow.max}
            error={errors.seatsPerRow}
          />
        </div>
      </div>

      <div className="space-y-5 border-t border-border px-4 py-5 sm:px-5">
        <Segmented label="Display" value={state.displayType} onChange={(v) => set('displayType', v)} options={DISPLAY_OPTIONS} />
        <SizeField
          value={state.sizeIn}
          onChange={(v) => set('sizeIn', v)}
          min={SIZE_MIN_IN}
          max={SIZE_MAX_IN}
          hint={
            buildSize !== undefined && facts.displayName ? (
              buildSize === Math.round(state.sizeIn) ? (
                <>Your build: {state.displayType === 'tv' ? facts.displayName : `${buildSize} in screen`}</>
              ) : (
                <button
                  type="button"
                  onClick={() => set('sizeIn', clampSize(buildSize))}
                  className="rounded font-medium text-accent-ink hover:underline"
                >
                  Use your build’s {buildSize} in
                </button>
              )
            ) : undefined
          }
        />
        <div>
          <span id="planner-layout-label" className="block text-sm/5 font-medium text-fg">
            Speaker layout
          </span>
          <div className="mt-1.5">
            <Listbox value={state.layout} onChange={(v: string) => set('layout', v)} aria-label="Speaker layout">
              {layouts.map((l) => (
                <ListboxOption key={l} value={l}>
                  <ListboxLabel className="tabular-nums">{l}</ListboxLabel>
                  <ListboxDescription>{layoutDescription(l)}</ListboxDescription>
                </ListboxOption>
              ))}
            </Listbox>
          </div>
        </div>
      </div>

      <SaveBar state={state} valid={valid} build={build} current={current} />
    </section>
  )
}

// ---------------------------------------------------------------------------
// Save
// ---------------------------------------------------------------------------

function SaveBar({
  state,
  valid,
  build,
  current,
}: {
  state: PlannerState
  valid: boolean
  build: BuildWithLines | null
  current: ReturnType<typeof useCurrentBuild>
}) {
  const setRoom = useMutation(api.builds.setRoom)
  const setLayout = useMutation(api.builds.setLayout)
  const [saving, setSaving] = useState(false)
  const room = valid ? toSavedRoom(state) : null
  const saved = room !== null && build !== null && sameRoom(build.room, room) && build.layout === state.layout

  async function save() {
    if (room === null) return
    setSaving(true)
    try {
      const id = await current.ensureBuild(state.layout)
      await setRoom({ id, room })
      if (build === null || build.layout !== state.layout) await setLayout({ id, layout: state.layout })
      showBuildToast({ message: `Saved your room and ${state.layout} layout`, tone: 'ok', action: { label: 'View build', href: '/build' } })
    } catch (e) {
      showBuildToast({ message: errorMessage(e, 'Your room didn’t save. Try again.'), tone: 'err' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border bg-panel px-4 py-3 sm:px-5 lg:sticky lg:bottom-0 lg:rounded-b-xl">
      {saved ? (
        <>
          <p className="flex items-center gap-2 text-sm/6 font-medium text-fg">
            <CircleCheck aria-hidden="true" className="size-4 shrink-0 text-ok" strokeWidth={2} />
            Saved to your build
          </p>
          <Button outline href="/build">
            View build
          </Button>
        </>
      ) : (
        <>
          <p className="min-w-0 flex-1 text-xs/5 text-fg-subtle">
            {!valid
              ? 'Fix the highlighted fields to save.'
              : build?.room
                ? 'Changed since you saved.'
                : 'Your build checks screen size and projector throw against it.'}
          </p>
          <Button onClick={() => void save()} disabled={!valid || saving} className="max-sm:w-full">
            {saving ? 'Saving' : build ? 'Save to my build' : 'Start a build with this room'}
          </Button>
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Legend and skeleton
// ---------------------------------------------------------------------------

function Legend({ hasHeights, hasSubs }: { hasHeights: boolean; hasSubs: boolean }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-3 text-xs/5 text-fg-muted">
      <li className="flex items-center gap-2">
        <span aria-hidden="true" className="size-2.5 rounded-full bg-accent" />
        Main seat
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden="true" className="size-2.5 rounded-[3px] bg-fg" />
        Speaker at ear level
      </li>
      {hasHeights && (
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="flex size-3.5 items-center justify-center rounded-full border border-dashed border-fg-muted">
            <span className="size-1.5 rounded-full bg-fg-muted" />
          </span>
          Ceiling speaker
        </li>
      )}
      {hasSubs && (
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="size-3 rounded-[3px] border border-fg-muted bg-raised" />
          Subwoofer
        </li>
      )}
      <li className="flex items-center gap-2">
        <span aria-hidden="true" className="size-2.5 rounded-[3px] bg-warn" />
        Off Dolby’s angle
      </li>
    </ul>
  )
}

function PlannerSkeleton() {
  return (
    <LoadingRegion label="Loading the planner" className="mt-8 grid gap-8 lg:mt-10 lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[24rem_minmax(0,1fr)]">
      <div className="rounded-xl border border-border bg-panel p-5 shadow-card">
        <Skeleton className="h-5 w-24" />
        <div className="mt-6 grid grid-cols-2 gap-3">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
        <div className="mt-5 space-y-5">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      </div>
      <div className="space-y-6">
        <div className="rounded-xl border border-border bg-panel p-5 shadow-card">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="mt-5 aspect-[4/5] w-full sm:aspect-[5/6]" />
        </div>
      </div>
    </LoadingRegion>
  )
}
