'use client'

import { useMemo } from 'react'
import { SOUNDBAR_LAYOUT } from '@/components/build/model'
import { factsOf, initialState, type PlannedBuild } from '@/components/planner/from-build'
import { computePlan } from '@/lib/planner/plan'
import { Room3D } from './room-3d'

/** A finished build in its room, or in a typical one when its owner hasn't measured theirs. */
export function BuildRoom({ layout, lines, room }: PlannedBuild) {
  const { state, plan } = useMemo(() => {
    const build = { layout, lines, room }
    const state = initialState(build, null)
    const facts = factsOf(build)
    return { state, plan: computePlan(state, { aspect: state.displayType === 'projector' && facts.aspect ? facts.aspect : '16:9', projector: facts.projector ?? null }) }
  }, [layout, lines, room])
  return (
    <section aria-label="This build in 3D" className="overflow-hidden rounded-xl border border-border bg-panel shadow-card">
      <Room3D plan={plan} lines={lines} displayType={state.displayType} sizeIn={state.sizeIn} soundbar={layout === SOUNDBAR_LAYOUT} />
    </section>
  )
}
