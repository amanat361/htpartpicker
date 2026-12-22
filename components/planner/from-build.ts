/** Planner inputs a build already answers: its room, layout, display and screen size. Pure. */
import type { BuildWithLines } from '@/components/build/model'
import type { PlanProjector } from '@/lib/planner/plan'
import { clampSize, defaultSize, displayAdvice } from '@/lib/planner/screen'
import { DEFAULT_STATE, fromSavedRoom, plannerLayoutFor, type DisplayType, type PlannerState } from '@/lib/planner/state'

export type PlannedBuild = Pick<BuildWithLines, 'lines' | 'room' | 'layout'>

export const NO_LINES: BuildWithLines['lines'] = []

export type BuildFacts = {
  displayType?: DisplayType
  displayName?: string
  /** TV size or screen diagonal, inches. */
  sizeIn?: number
  aspect?: string
  projector?: PlanProjector
}

const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined)

export function factsOf(build: Pick<PlannedBuild, 'lines'> | null | undefined): BuildFacts {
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

export function initialState(build: PlannedBuild | null, stored: Partial<PlannerState> | null): PlannerState {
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

