'use client'

/**
 * /build before the visitor has a build: pick a layout, then choose a display.
 * Nothing is created until they act.
 */
import { ChevronRight, Route, Ruler } from 'lucide-react'
import NextLink from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/components/catalyst/button'
import { useCurrentBuild } from '@/hooks/useCurrentBuild'
import { DEFAULT_LAYOUT } from '@/lib/catalog/layout'
import { LIVE_ROUTES } from '@/lib/routes'
import { cn } from '@/lib/ui/cn'
import { errorMessage, showBuildToast } from './build-toast'
import { chooseHref, LAYOUT_OPTIONS, layoutDescription, layoutLabel } from './model'

const COMMON = ['2.1', '3.1', '5.1', '5.1.2', '5.1.4', '7.1.4', 'soundbar'] as const

export function FirstRun() {
  const router = useRouter()
  const { ensureBuild } = useCurrentBuild()
  const [layout, setLayout] = useState<string>(DEFAULT_LAYOUT)
  const [more, setMore] = useState(false)
  const [busy, setBusy] = useState<'tv' | 'projector' | null>(null)
  const shown = more ? LAYOUT_OPTIONS : COMMON

  async function start(category: 'tv' | 'projector') {
    setBusy(category)
    try {
      await ensureBuild(layout)
      router.push(chooseHref('display', category))
    } catch (e) {
      showBuildToast({ message: errorMessage(e, 'Couldn’t start a build. Try again.'), tone: 'err' })
      setBusy(null)
    }
  }

  return (
    <div className="mx-auto max-w-2xl py-6 sm:py-12">
      <h1 className="text-[1.75rem]/9 font-semibold tracking-[-0.025em] text-fg sm:text-4xl/11">Start your build</h1>
      <p className="mt-2 text-base/7 text-fg-muted">Pick a speaker layout. You can change it any time.</p>

      <fieldset className="mt-8">
        <legend className="sr-only">Speaker layout</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {shown.map((l) => {
            const selected = l === layout
            return (
              <label
                key={l}
                className={cn(
                  'relative flex cursor-pointer flex-col rounded-lg border px-3 py-2.5 shadow-card transition-colors duration-150 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent',
                  selected ? 'border-accent bg-accent-soft' : 'border-border-strong bg-panel hover:border-fg/25'
                )}
              >
                <input
                  type="radio"
                  name="layout"
                  value={l}
                  checked={selected}
                  onChange={() => setLayout(l)}
                  className="sr-only"
                />
                <span className={cn('text-base/6 font-semibold tabular-nums', selected ? 'text-accent-ink' : 'text-fg')}>
                  {layoutLabel(l)}
                </span>
                <span className="text-xs/5 text-pretty text-fg-muted">{layoutDescription(l)}</span>
              </label>
            )
          })}
          {!more && (
            <button
              type="button"
              onClick={() => setMore(true)}
              className="flex items-center justify-center gap-1 rounded-lg border border-dashed border-border-strong px-3 py-2.5 text-sm/5 font-medium text-fg-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              More layouts
            </button>
          )}
        </div>
      </fieldset>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <Button disabled={busy !== null} onClick={() => void start('tv')}>
          {busy === 'tv' ? 'Starting' : 'Choose a TV'}
          <ChevronRight data-slot="icon" />
        </Button>
        <Button outline disabled={busy !== null} onClick={() => void start('projector')}>
          {busy === 'projector' ? 'Starting' : 'Choose a projector'}
        </Button>
      </div>

      {(LIVE_ROUTES.guided || LIVE_ROUTES.planner) && (
        <div className="mt-12 divide-y divide-border border-y border-border">
          {LIVE_ROUTES.guided && (
            <NextLink
              href="/guided"
              className="group flex items-center gap-3 py-3.5 focus-visible:outline-2 focus-visible:outline-accent"
            >
              <Route aria-hidden="true" className="size-5 shrink-0 text-fg-subtle" strokeWidth={1.75} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm/5 font-medium text-fg">Use the guided builder</span>
                <span className="block text-sm/5 text-fg-muted">Set a budget and a room, get a complete build.</span>
              </span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-subtle group-hover:text-fg-muted" strokeWidth={2} />
            </NextLink>
          )}
          {LIVE_ROUTES.planner && (
            <NextLink
              href="/planner"
              className="group flex items-center gap-3 py-3.5 focus-visible:outline-2 focus-visible:outline-accent"
            >
              <Ruler aria-hidden="true" className="size-5 shrink-0 text-fg-subtle" strokeWidth={1.75} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm/5 font-medium text-fg">Plan my room</span>
                <span className="block text-sm/5 text-fg-muted">Size the screen and place every speaker first.</span>
              </span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-subtle group-hover:text-fg-muted" strokeWidth={2} />
            </NextLink>
          )}
        </div>
      )}
    </div>
  )
}
