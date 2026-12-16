'use client'

/**
 * /guided: six short questions, then three complete builds side by side.
 * The catalog loads in the background while the visitor answers; the
 * recommender (lib/guided) runs in the browser once they finish.
 */
import { useMutation, useQuery } from 'convex/react'
import { Check, ChevronLeft, ChevronRight } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useRouter } from 'next/navigation'
import { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { Button } from '@/components/catalyst/button'
import { BuildToastPortal, errorMessage, showBuildToast } from '@/components/build/build-toast'
import { layoutLabel, type LeanProduct } from '@/components/build/model'
import { markOwned } from '@/components/build/owned'
import { EmptyState } from '@/components/ui/empty-state'
import { Kbd } from '@/components/ui/kbd'
import { setCurrentBuildId, useCurrentBuild } from '@/hooks/useCurrentBuild'
import { useEnsureSession } from '@/lib/auth/client'
import { ROOM_PRESETS, SOUNDBAR } from '@/lib/guided/presets'
import { recommend } from '@/lib/guided/recommend'
import type { GuidedAnswers, GuidedResult, GuidedRoom, PlanKey, PlanOption } from '@/lib/guided/types'
import { cn } from '@/lib/ui/cn'
import { Results, ResultsHeader, ResultsSkeleton } from './results'
import { parseExact, STEPS, useWizardState, type RoomChoice, type StepKey, type WizardState } from './state'
import { budgetLabel, BudgetStep, DisplayStep, LayoutStep, OwnedStep, PrioritiesStep, RoomStep } from './steps'

const QUESTIONS: Record<StepKey, { title: string; subtitle: string }> = {
  budget: { title: 'What’s your budget?', subtitle: 'Everything: display, sound and a source.' },
  room: { title: 'How big is the room?', subtitle: 'The room sets the screen size and the speakers.' },
  display: { title: 'TV or projector?', subtitle: 'A projector needs a darker room and a screen.' },
  layout: { title: 'How many speakers?', subtitle: 'The first number is ear-level speakers, then subs, then heights.' },
  priorities: { title: 'What matters most?', subtitle: 'Pick any, or none.' },
  owned: { title: 'Keeping any gear?', subtitle: 'What you keep goes in every plan at $0. Skip this if you’re buying everything.' },
}

export function GuidedBuilder() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-16 sm:px-6 sm:pt-10 lg:px-8">
      <CatalogBoundary>
        <Wizard />
      </CatalogBoundary>
      <BuildToastPortal />
    </div>
  )
}

function roomOf(choice: RoomChoice, state: WizardState, buildRoom: GuidedRoom | null): GuidedRoom | null {
  if (choice === 'build') return buildRoom
  if (choice === 'exact') {
    const parsed = parseExact(state.exact, state.answers.room)
    return 'room' in parsed ? parsed.room : null
  }
  return ROOM_PRESETS[choice].room
}

function Wizard() {
  const router = useRouter()
  const current = useCurrentBuild()
  const build = current.build ?? null
  const buildRoom = useMemo<GuidedRoom | null>(() => {
    const r = build?.room
    return r ? { widthFt: r.widthFt, lengthFt: r.lengthFt, heightFt: r.heightFt, seatDistanceFt: r.seatDistanceFt, rows: r.rows, seatsPerRow: r.seatsPerRow } : null
  }, [build?.room])
  const buildDisplay = build?.lines.find((l) => l.slot === 'display')?.product ?? null
  const buildReceiver = build?.lines.find((l) => l.slot === 'receiver')?.product ?? null

  const [state, update] = useWizardState(buildRoom)
  const [roomError, setRoomError] = useState<string | null>(null)
  const catalog = useQuery(api.guided.catalog) as LeanProduct[] | undefined
  const { answers, step } = state
  const onResults = step >= STEPS.length
  const key: StepKey | null = onResults ? null : STEPS[step]!

  // Move focus to the new question once it mounts, so keyboard and screen reader users follow along.
  const pendingFocus = useRef(false)
  const headingRef = useCallback((el: HTMLHeadingElement | null) => {
    if (!el || !pendingFocus.current) return
    pendingFocus.current = false
    el.focus({ preventScroll: true })
  }, [])

  const setAnswers = (patch: Partial<GuidedAnswers>) => update((s) => ({ ...s, answers: { ...s.answers, ...patch } }))
  const go = (next: number) => {
    pendingFocus.current = true
    update((s) => ({ ...s, step: Math.max(0, Math.min(next, STEPS.length)) }))
    window.scrollTo({ top: 0 })
  }

  function next() {
    if (key === 'room') {
      const room = roomOf(state.roomChoice, state, buildRoom)
      if (!room) {
        const parsed = parseExact(state.exact, answers.room)
        setRoomError('error' in parsed ? parsed.error : 'Choose a room size.')
        return
      }
      setRoomError(null)
      update((s) => ({ ...s, answers: { ...s.answers, room } }))
    }
    go(step + 1)
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key !== 'Enter' || e.defaultPrevented || e.nativeEvent.isComposing) return
    const t = e.target as HTMLElement
    // Buttons, links and open comboboxes handle Enter themselves.
    if (t.closest('button, a, textarea, [aria-expanded="true"]')) return
    if (t instanceof HTMLInputElement && !['radio', 'checkbox', 'range'].includes(t.type)) return
    e.preventDefault()
    next()
  }

  // Results
  const [computed, setComputed] = useState<{ for: GuidedAnswers; result: GuidedResult<LeanProduct> } | null>(null)
  useEffect(() => {
    if (!onResults || !catalog) return
    // Let the skeleton paint before the (synchronous) search runs.
    const id = window.setTimeout(() => setComputed({ for: answers, result: recommend(catalog, answers) }), 16)
    return () => window.clearTimeout(id)
  }, [onResults, catalog, answers])
  // Never show plans computed for older answers.
  const result = computed !== null && computed.for === answers ? computed.result : null

  const ensureSession = useEnsureSession()
  const createFromPlan = useMutation(api.guided.createFromPlan)
  const [busy, setBusy] = useState<PlanKey | null>(null)

  async function use(option: PlanOption<LeanProduct>) {
    setBusy(option.key)
    try {
      await ensureSession()
      const owned = option.lines.filter((l) => l.owned).map((l) => l.product.name)
      const { id } = await createFromPlan({
        name: option.layout === SOUNDBAR ? `${option.label} soundbar build` : `${option.label} ${option.layout} build`,
        layout: option.layout,
        room: answers.room,
        items: option.lines.map((l) => ({ slot: l.slot, productId: l.product._id as Id<'products'>, qty: l.qty })),
        ...(owned.length > 0 ? { notes: `Already own: ${owned.join(', ')}. The guided plan counted them at $0.` } : {}),
      })
      markOwned(
        id,
        option.lines.filter((l) => l.owned).map((l) => l.product._id)
      )
      setCurrentBuildId(id)
      router.push('/build')
    } catch (e) {
      showBuildToast({ message: errorMessage(e, 'Couldn’t create the build. Try again.'), tone: 'err' })
      setBusy(null)
    }
  }

  if (onResults) {
    return (
      <div>
        <ResultsHeader answers={answers} onEdit={() => go(0)} />
        {result === null || !catalog ? (
          <ResultsSkeleton />
        ) : (
          <Results result={result} answers={answers} busy={busy} onUse={(o) => void use(o)} onEdit={() => go(0)} />
        )}
      </div>
    )
  }

  const q = QUESTIONS[key!]
  const last = step === STEPS.length - 1
  return (
    <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16">
      <StepRail state={state} catalog={catalog} onGo={go} />
      <form
        className="mx-auto max-w-2xl pb-24 sm:pb-0 lg:mx-0"
        onSubmit={(e) => {
          e.preventDefault()
          next()
        }}
        onKeyDown={onKeyDown}
        noValidate
      >
        <Progress step={step} />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={key}
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          >
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="mt-5 text-[1.75rem]/9 font-semibold tracking-[-0.025em] text-balance text-fg outline-none sm:text-4xl/11 lg:mt-0"
            >
              {q.title}
            </h1>
            <p className="mt-2 text-base/7 text-pretty text-fg-muted">{q.subtitle}</p>
            <div className="mt-8">
              {key === 'budget' && <BudgetStep budget={answers.budget} onChange={(budget) => setAnswers({ budget })} />}
              {key === 'room' && (
                <RoomStep
                  state={state}
                  buildRoom={buildRoom}
                  error={roomError}
                  onChoose={(choice) => {
                    setRoomError(null)
                    update((s) => {
                      const room = roomOf(choice, s, buildRoom)
                      return { ...s, roomChoice: choice, answers: room ? { ...s.answers, room } : s.answers }
                    })
                  }}
                  onExact={(field, value) => {
                    setRoomError(null)
                    update((s) => ({ ...s, exact: { ...s.exact, [field]: value } }))
                  }}
                />
              )}
              {key === 'display' && <DisplayStep answers={answers} onChange={(display) => setAnswers({ display })} />}
              {key === 'layout' && <LayoutStep answers={answers} onChange={(layout) => setAnswers({ layout })} />}
              {key === 'priorities' && <PrioritiesStep priorities={answers.priorities} onChange={(priorities) => setAnswers({ priorities })} />}
              {key === 'owned' && (
                <OwnedStep
                  answers={answers}
                  catalog={catalog}
                  buildDisplay={buildDisplay}
                  buildReceiver={buildReceiver}
                  onChange={(owned) => setAnswers({ owned })}
                />
              )}
            </div>
          </motion.div>
        </AnimatePresence>

        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-panel/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:static sm:mt-10 sm:border-t sm:bg-transparent sm:pt-6 sm:pb-0 sm:backdrop-blur-none">
          <div className="flex h-16 items-center justify-end gap-3 px-4 sm:h-auto sm:px-0">
            <span className="mr-auto hidden items-center gap-1.5 text-xs/5 text-fg-subtle sm:flex">
              Press <Kbd>Enter</Kbd> to continue
            </span>
            {step > 0 && (
              <Button plain onClick={() => go(step - 1)}>
                <ChevronLeft data-slot="icon" />
                Back
              </Button>
            )}
            <Button type="submit">
              {last ? 'See my builds' : 'Continue'}
              <ChevronRight data-slot="icon" />
            </Button>
          </div>
        </div>
      </form>
    </div>
  )
}

const STEP_NAMES: Record<StepKey, string> = {
  budget: 'Budget',
  room: 'Room',
  display: 'Display',
  layout: 'Speakers',
  priorities: 'Priorities',
  owned: 'Gear you own',
}

/** The answer a finished step gave, in a few words. */
function answerText(key: StepKey, state: WizardState, catalog: LeanProduct[] | undefined): string {
  const a = state.answers
  switch (key) {
    case 'budget':
      return budgetLabel(a.budget)
    case 'room':
      return state.roomChoice === 'build'
        ? 'My build’s room'
        : state.roomChoice === 'exact'
          ? `${Number(a.room.widthFt.toFixed(1))} × ${Number(a.room.lengthFt.toFixed(1))} ft`
          : `${ROOM_PRESETS[state.roomChoice].label} room`
    case 'display':
      return a.display === 'recommend' ? 'Pick for me' : a.display === 'tv' ? 'TV' : 'Projector'
    case 'layout':
      return a.layout === 'recommend' ? 'Pick for me' : layoutLabel(a.layout)
    case 'priorities': {
      const p = a.priorities
      const on = [p.movies && 'Movies', p.gaming && 'Gaming', p.music && 'Music', p.tidy && 'Tidy'].filter(Boolean)
      return on.length ? on.join(', ') : 'No preference'
    }
    case 'owned': {
      const ids = [a.owned.displayId, a.owned.receiverId].filter((x): x is string => !!x)
      if (ids.length === 0) return 'Buying everything'
      const names = ids.map((id) => catalog?.find((p) => p._id === id)?.name).filter(Boolean)
      return names.length ? names.join(', ') : `${ids.length} kept`
    }
  }
}

/** Desktop: every step with its answer so far; finished steps jump back. */
function StepRail({ state, catalog, onGo }: { state: WizardState; catalog: LeanProduct[] | undefined; onGo: (i: number) => void }) {
  return (
    <nav aria-label="Steps" className="max-lg:hidden">
      <ol className="sticky top-24 space-y-1">
        {STEPS.map((s, i) => {
          const done = i < state.step
          const now = i === state.step
          const body = (
            <>
              <span
                aria-hidden="true"
                className={cn(
                  'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[0.6875rem]/none font-semibold tabular-nums',
                  done && 'bg-accent text-accent-fg',
                  now && 'bg-panel text-accent-ink ring-2 ring-accent ring-inset',
                  !done && !now && 'bg-panel text-fg-subtle ring-1 ring-border-strong ring-inset'
                )}
              >
                {done ? <Check className="size-3" strokeWidth={3} /> : i + 1}
              </span>
              <span className="min-w-0">
                <span className={cn('block text-sm/6 font-medium', now ? 'text-fg' : done ? 'text-fg' : 'text-fg-subtle')}>{STEP_NAMES[s]}</span>
                {done && <span className="block truncate text-xs/5 text-fg-muted tabular-nums">{answerText(s, state, catalog)}</span>}
              </span>
            </>
          )
          return (
            <li key={s}>
              {done ? (
                <button
                  type="button"
                  onClick={() => onGo(i)}
                  className="flex w-full items-start gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent"
                >
                  {body}
                  <span className="sr-only">, edit</span>
                </button>
              ) : (
                <div aria-current={now ? 'step' : undefined} className="flex items-start gap-3 px-2 py-1.5">
                  {body}
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function Progress({ step }: { step: number }) {
  const key = STEPS[step]
  return (
    <div className="lg:hidden">
      <p className="text-sm/5 text-fg-muted tabular-nums">
        Step {step + 1} of {STEPS.length}
        {key && <span className="text-fg-subtle"> · {STEP_NAMES[key]}</span>}
      </p>
      <div
        role="progressbar"
        aria-label="Progress"
        aria-valuemin={1}
        aria-valuemax={STEPS.length}
        aria-valuenow={step + 1}
        className="mt-2 grid gap-1"
        style={{ gridTemplateColumns: `repeat(${STEPS.length}, minmax(0, 1fr))` }}
      >
        {STEPS.map((s, i) => (
          <span key={s} className={cn('h-1 rounded-full transition-colors duration-200', i <= step ? 'bg-accent' : 'bg-fg/10')} />
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Catalog errors
// ---------------------------------------------------------------------------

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
        className="mx-auto mt-6 max-w-2xl rounded-xl border border-border bg-panel shadow-card"
      />
    )
  }
}
