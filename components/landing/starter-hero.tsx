'use client'

/**
 * The homepage's opening: set a budget, pick a TV or a projector, and see a complete build in a
 * rendered room with every part and the total. "Use this build" copies it into the visitor's build list.
 */
import { useMutation } from 'convex/react'
import { ArrowRight, Check } from 'lucide-react'
import NextLink from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { StartEmptyButton } from '@/components/build/start-empty'
import { Button } from '@/components/catalyst/button'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { setCurrentBuildId } from '@/hooks/useCurrentBuild'
import { useEnsureSession } from '@/lib/auth/client'
import { cn } from '@/lib/ui/cn'
import type { Slot } from '@/lib/catalog/types'
import type { Starter } from './data'
import { RoomStage } from './room-stage'

const usd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`
const LAYOUT_WORDS: Record<string, string> = { soundbar: 'Soundbar system' }

export function StarterHero({ starters }: { starters: Starter[] }) {
  const router = useRouter()
  const ensureSession = useEnsureSession()
  const createFromPlan = useMutation(api.guided.createFromPlan)
  const [display, setDisplay] = useState<Starter['display']>('tv')
  const [budget, setBudget] = useState(6000)
  const [spot, setSpot] = useState<Slot | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)

  const options = useMemo(() => starters.filter((s) => s.display === display), [starters, display])
  // The closest stop this screen type has (projectors start higher).
  const index = options.reduce((best, s, i) => (Math.abs(s.budget - budget) < Math.abs(options[best]!.budget - budget) ? i : best), 0)
  const starter = options[index]

  async function use(s: Starter) {
    setBusy(true)
    setError(false)
    try {
      await ensureSession()
      const { id } = await createFromPlan({
        name: s.layout === 'soundbar' ? `${usd(s.budget)} soundbar build` : `${usd(s.budget)} ${s.layout} build`,
        layout: s.layout,
        items: s.lines.map((l) => ({ slot: l.slot, productId: l.id as Id<'products'>, qty: l.qty })),
      })
      setCurrentBuildId(id)
      router.push('/build')
    } catch {
      setError(true)
      setBusy(false)
    }
  }

  return (
    <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-14 lg:px-8">
      <div className="grid items-end gap-x-16 gap-y-8 lg:grid-cols-[1fr_27rem]">
        <div>
          <h1 className="text-[2.75rem]/[1] font-semibold tracking-[-0.045em] text-balance text-fg sm:text-7xl/[0.96]">
            Build your home theater like a PC
          </h1>
          <p className="mt-5 max-w-md text-lg/7 text-pretty text-fg-muted">Set a budget and get a full system that works together, then swap any part.</p>
        </div>

        {starter && (
          <div>
            <div className="flex items-end justify-between gap-4">
              <label htmlFor="budget" className="block">
                <span className="block text-sm/5 text-fg-muted">Budget</span>
                <output htmlFor="budget" className="mt-1 block text-4xl/none font-semibold tracking-[-0.03em] text-fg tabular-nums">
                  {usd(starter.budget)}
                </output>
              </label>
              <div role="radiogroup" aria-label="Screen" className="flex rounded-lg bg-fg/6 p-0.5">
                {(['tv', 'projector'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    role="radio"
                    aria-checked={display === d}
                    onClick={() => setDisplay(d)}
                    className={cn(
                      'h-9 rounded-md px-3.5 text-sm/5 font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent',
                      display === d ? 'bg-panel text-fg shadow-card dark:bg-border-strong' : 'text-fg-muted hover:text-fg'
                    )}
                  >
                    {d === 'tv' ? 'TV' : 'Projector'}
                  </button>
                ))}
              </div>
            </div>
            <input
              id="budget"
              type="range"
              min={0}
              max={options.length - 1}
              step={1}
              value={index}
              onChange={(e) => setBudget(options[Number(e.target.value)]!.budget)}
              aria-valuetext={usd(starter.budget)}
              style={{ '--fill': `${(index / Math.max(1, options.length - 1)) * 100}%` } as React.CSSProperties}
              className="range mt-4"
            />
            <div className="mt-5 flex items-center gap-3">
              <Button onClick={() => void use(starter)} disabled={busy} className="flex-1 py-2.5! text-base/6!">
                {busy ? 'Making your build' : 'Use this build'}
              </Button>
              <StartEmptyButton className="py-2.5! text-base/6!" />
            </div>
            {error && (
              <p role="alert" className="mt-2 text-sm/5 text-err">
                We couldn’t make that build. Try again.
              </p>
            )}
          </div>
        )}
      </div>

      {starter && (
        <div className="mt-9 overflow-hidden rounded-2xl bg-panel shadow-card ring-1 ring-border max-sm:-mx-4 max-sm:rounded-none">
          <RoomStage starter={starter} neighbors={[options[index - 1], options[index + 1]]} active={spot} onActive={setSpot} />
          <div className="grid gap-x-10 gap-y-6 p-5 sm:p-7 lg:grid-cols-[13rem_1fr]">
            <div className="flex flex-col max-lg:flex-row max-lg:items-end max-lg:justify-between">
              <div>
                <p className="text-sm/5 text-fg-muted">{LAYOUT_WORDS[starter.layout] ?? `${starter.layout} system`}</p>
                <p className="mt-1 text-3xl/9 font-semibold tracking-[-0.03em] text-fg tabular-nums">{usd(starter.total)}</p>
                <p className="mt-2 flex items-center gap-1.5 text-sm/5 font-medium text-ok">
                  <Check aria-hidden="true" className="size-4" strokeWidth={2.5} />
                  Works together
                </p>
              </div>
              <NextLink
                href={`/guided?budget=${starter.budget}&display=${starter.display}`}
                className="group mt-auto inline-flex items-center gap-1 rounded-sm text-sm/6 font-semibold text-accent-ink"
              >
                Fit it to my room
                <ArrowRight aria-hidden="true" className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" />
              </NextLink>
            </div>
            <ul className="grid content-start gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
              {starter.lines.map((l) => (
                <li
                  key={l.slot}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setSpot(l.slot)}
                  onPointerLeave={(e) => e.pointerType === 'mouse' && setSpot(null)}
                  onFocus={() => setSpot(l.slot)}
                  onBlur={() => setSpot(null)}
                  className="flex min-w-0 items-baseline justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs/4 text-fg-subtle">{l.label}</p>
                    <p className="mt-0.5 line-clamp-2 text-sm/5 font-medium text-fg">
                      <NextLink href={`/product/${l.slug}`} className="rounded-sm hover:underline hover:decoration-fg-subtle hover:underline-offset-2">
                        {l.name}
                      </NextLink>
                    </p>
                  </div>
                  <p className="shrink-0 text-sm/5 text-fg-muted tabular-nums">
                    {l.note && <span className="mr-2 text-fg-subtle">{l.note}</span>}
                    {usd(l.cost)}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  )
}
