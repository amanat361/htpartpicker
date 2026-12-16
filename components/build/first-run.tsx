'use client'

/**
 * /build before the visitor has a build: pick a layout, then choose a display.
 * Nothing is created until they act.
 */
import { useMutation } from 'convex/react'
import { ChevronRight, Route, Ruler, type LucideIcon } from 'lucide-react'
import NextLink from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useSyncExternalStore } from 'react'
import { Button } from '@/components/catalyst/button'
import { api } from '@/convex/_generated/api'
import { setCurrentBuildId, useCurrentBuild } from '@/hooks/useCurrentBuild'
import { useEnsureSession } from '@/lib/auth/client'
import { DEFAULT_LAYOUT } from '@/lib/catalog/layout'
import { LIVE_ROUTES } from '@/lib/routes'
import { cn } from '@/lib/ui/cn'
import { errorMessage, showBuildToast } from './build-toast'
import { chooseHref, LAYOUT_OPTIONS, layoutDescription, layoutLabel, SOUNDBAR_LAYOUT } from './model'

const COMMON = ['2.1', '3.1', '5.1', '5.1.2', '5.1.4', '7.1.4', 'soundbar'] as const

/**
 * "Start a new build" from an existing build shows this same first-run screen instead of quietly
 * copying the old layout. Nothing is created until a display is chosen; this flag only says the
 * page should show the picker rather than the current build.
 */
let fresh = false
const listeners = new Set<() => void>()
export function setFreshStart(on: boolean) {
  fresh = on
  for (const l of listeners) l()
}
export function useFreshStart(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => fresh,
    () => false
  )
}

/** "5.1.2 TV build", "Soundbar projector build": tells builds apart in My builds. */
export function newBuildName(layout: string, display: 'tv' | 'projector'): string {
  const kind = display === 'tv' ? 'TV' : 'projector'
  return layout === SOUNDBAR_LAYOUT ? `Soundbar ${kind} build` : `${layout} ${kind} build`
}

export function FirstRun({ restart = false }: { restart?: boolean }) {
  const router = useRouter()
  const { ensureBuild } = useCurrentBuild()
  const ensureSession = useEnsureSession()
  const create = useMutation(api.builds.create)
  const setSoundbar = useMutation(api.buildView.setSoundbarSetup)
  const [layout, setLayout] = useState<string>(DEFAULT_LAYOUT)
  const [more, setMore] = useState(false)
  const [busy, setBusy] = useState<'tv' | 'projector' | null>(null)
  const shown = more ? LAYOUT_OPTIONS : COMMON

  async function start(category: 'tv' | 'projector') {
    setBusy(category)
    try {
      const name = newBuildName(layout, category)
      if (restart) {
        // A second build: always a new one, never the build already open.
        await ensureSession()
        const soundbar = layout === SOUNDBAR_LAYOUT
        const { id } = await create({ name, layout: soundbar ? undefined : layout })
        if (soundbar) await setSoundbar({ id })
        setCurrentBuildId(id)
        setFreshStart(false)
      } else {
        await ensureBuild(layout, name)
      }
      router.push(chooseHref('display', category))
    } catch (e) {
      showBuildToast({ message: errorMessage(e, 'Couldn’t start a build. Try again.'), tone: 'err' })
      setBusy(null)
    }
  }

  return (
    <div className="mx-auto max-w-3xl py-4 sm:py-10">
      <h1 className="text-[1.75rem]/9 font-semibold tracking-[-0.025em] text-balance text-fg sm:text-5xl/14">
        {restart ? 'Start a new build' : 'Start your system'}
      </h1>
      <p className="mt-3 max-w-xl text-base/7 text-pretty text-fg-muted sm:text-lg/8">
        Pick how many speakers, then the screen you’ll watch. We check every part as you add it.
      </p>

      <fieldset className="mt-10">
        <legend className="text-sm/6 font-semibold text-fg">Speaker layout</legend>
        <p className="text-sm/6 text-fg-muted">You can change it any time.</p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {shown.map((l) => {
            const selected = l === layout
            return (
              <label
                key={l}
                className={cn(
                  'relative flex cursor-pointer flex-col rounded-xl border bg-panel px-4 py-3 shadow-card transition-[border-color,box-shadow] duration-150 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent',
                  selected ? 'border-accent ring-1 ring-accent ring-inset' : 'border-border hover:border-border-strong'
                )}
              >
                <input type="radio" name="layout" value={l} checked={selected} onChange={() => setLayout(l)} className="sr-only" />
                <span className={cn('text-lg/7 font-semibold tracking-[-0.01em] tabular-nums', selected ? 'text-accent-ink' : 'text-fg')}>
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
              className="flex items-center justify-center gap-1 rounded-xl border border-dashed border-border-strong px-4 py-3 text-sm/5 font-medium text-fg-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              More layouts
            </button>
          )}
        </div>
      </fieldset>

      <div className="mt-10">
        <p className="text-sm/6 font-semibold text-fg">Then choose your screen</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button disabled={busy !== null} onClick={() => void start('tv')} className="max-sm:w-full">
            {busy === 'tv' ? 'Starting' : 'Choose a TV'}
            <ChevronRight data-slot="icon" />
          </Button>
          <Button outline disabled={busy !== null} onClick={() => void start('projector')} className="max-sm:w-full">
            {busy === 'projector' ? 'Starting' : 'Choose a projector'}
          </Button>
          {restart && (
            <Button plain disabled={busy !== null} onClick={() => setFreshStart(false)} className="max-sm:w-full">
              Back to my build
            </Button>
          )}
        </div>
        <p className="mt-3 text-sm/6 text-fg-muted">Already own your TV? Add it like any part, then mark it as owned so it leaves the total.</p>
      </div>

      {(LIVE_ROUTES.guided || LIVE_ROUTES.planner) && (
        <div className="mt-14">
          <h2 className="text-sm/6 font-semibold text-fg">Not sure where to start?</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {LIVE_ROUTES.guided && (
              <StartCard
                href="/guided"
                icon={Route}
                title="Use the guided builder"
                description="Set a budget, keep gear you own, get three complete builds."
              />
            )}
            {LIVE_ROUTES.planner && (
              <StartCard href="/planner" icon={Ruler} title="Plan my room" description="Size the screen and place every speaker first." />
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function StartCard({ href, icon: Icon, title, description }: { href: string; icon: LucideIcon; title: string; description: string }) {
  return (
    <NextLink
      href={href}
      className="group flex items-start gap-3 rounded-xl border border-border bg-panel p-4 shadow-card transition-colors duration-150 hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-accent-ink" strokeWidth={1.75} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm/6 font-semibold text-fg">{title}</span>
        <span className="block text-sm/5 text-pretty text-fg-muted">{description}</span>
      </span>
      <ChevronRight aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-fg-subtle transition-colors group-hover:text-fg" strokeWidth={2} />
    </NextLink>
  )
}
