'use client'

/**
 * Build for a budget: the questions on the left, a complete build on the right that updates as they
 * change. Used by /guided and as the first screen of /build. The recommender (lib/guided) runs in
 * the browser on the cached catalog feed.
 */
import { useMutation } from 'convex/react'
import { useRouter } from 'next/navigation'
import { Component, useDeferredValue, useEffect, useMemo, useState } from 'react'
import { BuildToastPortal, errorMessage, showBuildToast } from '@/components/build/build-toast'
import type { LeanProduct } from '@/components/build/model'
import { markOwned } from '@/components/build/owned'
import { Button } from '@/components/catalyst/button'
import { EmptyState } from '@/components/ui/empty-state'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { useCatalog } from '@/hooks/useCatalog'
import { setCurrentBuildId, useCurrentBuild } from '@/hooks/useCurrentBuild'
import { useEnsureSession } from '@/lib/auth/client'
import { ROOM_PRESETS, SOUNDBAR } from '@/lib/guided/presets'
import { recommend } from '@/lib/guided/recommend'
import type { GuidedAnswers, GuidedResult, GuidedRoom, PlanKey, PlanOption } from '@/lib/guided/types'
import { Controls } from './controls'
import { Results, ResultsSkeleton } from './results'
import { parseExact, useBuilderState, type RoomChoice } from './state'

export function GuidedBuilder({
  title = 'Build for your budget',
  action,
  onCreated,
}: {
  title?: string
  /** Shown beside the title: the way out for people who would rather pick every part. */
  action?: React.ReactNode
  onCreated?: () => void
}) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-8 pb-28 sm:px-6 sm:pt-12 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <h1 className="text-3xl/9 font-semibold tracking-[-0.035em] text-balance text-fg sm:text-5xl/[1.05]">{title}</h1>
        {action}
      </div>
      <CatalogBoundary>
        <Builder onCreated={onCreated} />
      </CatalogBoundary>
      <BuildToastPortal />
    </div>
  )
}

function Builder({ onCreated }: { onCreated?: () => void }) {
  const router = useRouter()
  const current = useCurrentBuild()
  const room = current.build?.room
  const buildRoom = useMemo<GuidedRoom | null>(
    () =>
      room
        ? { widthFt: room.widthFt, lengthFt: room.lengthFt, heightFt: room.heightFt, seatDistanceFt: room.seatDistanceFt, rows: room.rows, seatsPerRow: room.seatsPerRow }
        : null,
    [room]
  )
  const { state, update, ready, touchRoom } = useBuilderState(buildRoom)
  const catalog = useCatalog('all')
  const [roomError, setRoomError] = useState<string | null>(null)
  const [shown, setShown] = useState<PlanKey>('balanced')

  // The controls stay instant; the plan follows at lower priority, with the last one on screen.
  const answers = useDeferredValue(state.answers)
  const [computed, setComputed] = useState<{ for: GuidedAnswers; result: GuidedResult<LeanProduct> } | null>(null)
  useEffect(() => {
    if (!ready || !catalog) return
    const id = window.setTimeout(() => setComputed({ for: answers, result: recommend(catalog, answers) }), 40)
    return () => window.clearTimeout(id)
  }, [ready, catalog, answers])

  const onAnswers = (patch: Partial<GuidedAnswers>) => update((s) => ({ ...s, answers: { ...s.answers, ...patch } }))

  function onRoom(choice: RoomChoice) {
    touchRoom()
    setRoomError(null)
    update((s) => {
      const next = choice === 'build' ? buildRoom : choice === 'exact' ? null : ROOM_PRESETS[choice].room
      return { ...s, roomChoice: choice, answers: next ? { ...s.answers, room: next } : s.answers }
    })
  }

  function onExact(key: keyof typeof state.exact, value: string) {
    const exact = { ...state.exact, [key]: value }
    const parsed = parseExact(exact, state.answers.room)
    setRoomError('error' in parsed ? parsed.error : null)
    update((s) => ({ ...s, exact, answers: 'room' in parsed ? { ...s.answers, room: parsed.room } : s.answers }))
  }

  const ensureSession = useEnsureSession()
  const createFromPlan = useMutation(api.guided.createFromPlan)
  const [busy, setBusy] = useState(false)

  async function use(option: PlanOption<LeanProduct>) {
    setBusy(true)
    try {
      await ensureSession()
      const owned = option.lines.filter((l) => l.owned)
      const { id } = await createFromPlan({
        name: option.layout === SOUNDBAR ? 'Soundbar build' : `${option.layout} ${option.displayKind === 'tv' ? 'TV' : 'projector'} build`,
        layout: option.layout,
        room: state.answers.room,
        items: option.lines.map((l) => ({ slot: l.slot, productId: l.product._id as Id<'products'>, qty: l.qty })),
        ...(owned.length > 0 ? { notes: `Already own: ${owned.map((l) => l.product.name).join(', ')}.` } : {}),
      })
      markOwned(
        id,
        owned.map((l) => l.product._id)
      )
      setCurrentBuildId(id)
      onCreated?.()
      router.push('/build')
    } catch (e) {
      showBuildToast({ message: errorMessage(e, 'We couldn’t make that build. Try again.'), tone: 'err' })
      setBusy(false)
    }
  }

  return (
    <div className="mt-8 grid gap-x-14 gap-y-10 sm:mt-10 lg:grid-cols-[19rem_minmax(0,1fr)]">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <Controls state={state} buildRoom={buildRoom} roomError={roomError} catalog={catalog} onAnswers={onAnswers} onRoom={onRoom} onExact={onExact} />
      </div>
      <section aria-label="Suggested build" className="min-w-0">
        {computed === null ? (
          <ResultsSkeleton />
        ) : (
          <Results result={computed.result} shown={shown} onShow={setShown} busy={busy} stale={computed.for !== state.answers} onUse={(o) => void use(o)} />
        )}
      </section>
    </div>
  )
}

class CatalogBoundary extends Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <EmptyState
        title="The catalog didn’t load"
        description="Check your connection, then reload the page. Your answers are kept."
        action={<Button onClick={() => window.location.reload()}>Reload</Button>}
        className="mt-8"
      />
    )
  }
}
