'use client'

/**
 * After an add on a phone: a bottom sheet that confirms where the part went and
 * offers the build's next empty slot as one big tap, so the visitor keeps
 * building from the catalog without a trip to /build. "Keep shopping" closes
 * it; "View build" goes to the list.
 *
 * - Call `announceAdded()` where the add succeeds instead of the "Added to ..."
 *   toast. On a phone it opens this sheet and clears any toast; on wider
 *   screens (or with no sheet host mounted) it shows the usual toast, so one
 *   add never raises both.
 * - Like the toast, every component that can add renders <NextPartHost />; the
 *   first one mounted draws the sheet.
 * - "Next" comes from next-part-model.ts: the build list's empty slots for
 *   this layout (soundbar setups, projector screens, speaker counts), with
 *   owned parts filling their slots.
 */
import { ArrowRight, Check, ChevronRight } from 'lucide-react'
import NextLink from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useId, useRef, useSyncExternalStore } from 'react'
import { Button } from '@/components/catalyst/button'
import { Dialog, DialogActions, DialogBody, DialogDescription, DialogTitle } from '@/components/catalyst/dialog'
import { useCurrentBuild } from '@/hooks/useCurrentBuild'
import { SLOTS, type Slot } from '@/lib/catalog/types'
import { dismissBuildToast, showBuildToast } from './build-toast'
import { nextParts } from './next-part-model'
import { useOwned } from './owned'

/** Below Tailwind's `md`, where the build list switches to card rows. */
const PHONE_QUERY = '(max-width: 47.999rem)'
/** Extra empty slots listed under the main suggestion. */
const MORE = 3

type Added = { slot: Slot; productName: string; key: number; path: string }

let shown: Added | null = null
let seq = 0
const hosts: string[] = []
const listeners = new Set<() => void>()
const emit = () => {
  for (const l of listeners) l()
}
function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

function isPhone(): boolean {
  try {
    return window.matchMedia(PHONE_QUERY).matches
  } catch {
    return false
  }
}

/** Tell the visitor a part landed in `slot`: the next-part sheet on phones, a toast elsewhere. */
export function announceAdded({ slot, productName }: { slot: Slot; productName: string }) {
  if (hosts.length > 0 && isPhone()) {
    dismissBuildToast()
    shown = { slot, productName, key: ++seq, path: window.location.pathname }
    emit()
    return
  }
  showBuildToast({ message: `Added to ${SLOTS[slot].label}`, action: { label: 'View build', href: '/build' } })
}

export function closeNextPart() {
  if (shown === null) return
  shown = null
  emit()
}

export function NextPartHost() {
  const id = useId()
  useEffect(() => {
    hosts.push(id)
    emit()
    return () => {
      const at = hosts.indexOf(id)
      if (at !== -1) hosts.splice(at, 1)
      emit()
    }
  }, [id])
  const isHost = useSyncExternalStore(subscribe, () => hosts[0] === id, () => false)
  const added = useSyncExternalStore(subscribe, () => shown, () => null)
  if (!isHost) return null
  // Kept mounted while closed so the Dialog can play its leave transition.
  return <NextPartSheet added={added} />
}

function NextPartSheet({ added }: { added: Added | null }) {
  // The last thing shown, so the sheet keeps its content while it slides out.
  const last = useRef<Added | null>(null)
  if (added) last.current = added
  const view = added ?? last.current
  const open = added !== null

  // Any navigation (a sheet link, the back button) closes it.
  const pathname = usePathname()
  useEffect(() => {
    if (added && pathname !== added.path) closeNextPart()
  }, [added, pathname])

  return (
    <Dialog open={open} onClose={closeNextPart} size="sm">
      {view && <SheetContent key={view.key} added={view} />}
    </Dialog>
  )
}

function SheetContent({ added }: { added: Added }) {
  const { build } = useCurrentBuild()
  const lines = build?.lines ?? []
  const owned = useOwned(build?._id ?? null, lines, build?.notes)
  const plan = build ? nextParts(build.layout, lines, { justAdded: added.slot, isOwned: owned.has }) : null
  const [next, ...rest] = plan?.missing ?? []
  const more = rest.slice(0, MORE)
  const hidden = rest.length - more.length

  return (
    <>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-ok-soft text-ok">
          <Check aria-hidden="true" className="size-4" strokeWidth={2.5} />
        </span>
        <div className="min-w-0 flex-1">
          <DialogTitle>Added to {SLOTS[added.slot].label}</DialogTitle>
          <DialogDescription className="mt-0.5! truncate">{added.productName}</DialogDescription>
        </div>
      </div>

      {plan && (
        <div className="mt-5">
          <div className="flex items-baseline justify-between gap-3 text-xs/5 text-fg-subtle tabular-nums">
            <span>
              {plan.filled} of {plan.total} parts chosen
              {plan.owned > 0 ? ` · ${plan.owned} owned` : ''}
            </span>
            {!plan.complete && <span>{plan.missing.length} to go</span>}
          </div>
          <div
            role="progressbar"
            aria-label="Parts chosen"
            aria-valuemin={0}
            aria-valuemax={plan.total}
            aria-valuenow={plan.filled}
            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-raised"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out motion-reduce:transition-none"
              style={{ width: `${plan.total ? (plan.filled / plan.total) * 100 : 0}%` }}
            />
          </div>
        </div>
      )}

      <DialogBody className="mt-5">
        {next ? (
          <>
            <Button href={next.href} onClick={closeNextPart} className="h-12 w-full justify-between text-base/6">
              <span>
                {next.label}
                {next.speakers && <span className="ml-1.5 font-normal opacity-80">({next.speakers})</span>}
              </span>
              <ArrowRight data-slot="icon" aria-hidden="true" />
            </Button>
            {next.alternatives.length > 0 && (
              <p className="mt-2 text-center text-sm/5 text-fg-muted">
                {next.alternatives.map((a, i) => (
                  <span key={a.category}>
                    {i > 0 && ', '}
                    or{' '}
                    <NextLink
                      href={a.href}
                      onClick={closeNextPart}
                      className="rounded font-medium text-accent-ink underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      {a.label.replace(/^Choose /, 'choose ')}
                    </NextLink>
                  </span>
                ))}
              </p>
            )}
            {more.length > 0 && (
              <div className="mt-5">
                <p className="text-xs/5 font-medium text-fg-subtle">Still missing</p>
                <ul className="mt-1 divide-y divide-border border-y border-border">
                  {more.map((m) => (
                    <li key={m.slot}>
                      <NextLink
                        href={m.href}
                        onClick={closeNextPart}
                        className="flex min-h-11 items-center gap-3 py-2 text-sm/5 text-fg hover:text-accent-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
                      >
                        <span className="w-20 shrink-0 text-fg-subtle">{SLOTS[m.slot].label}</span>
                        <span className="min-w-0 flex-1 truncate font-medium">{m.label}</span>
                        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-subtle" strokeWidth={2} />
                      </NextLink>
                    </li>
                  ))}
                </ul>
                {hidden > 0 && <p className="mt-2 text-xs/5 text-fg-subtle">and {hidden} more on your build</p>}
              </div>
            )}
          </>
        ) : plan?.complete ? (
          <p className="text-sm/6 text-fg-muted">Every part your layout calls for is chosen. Check compatibility and prices on your build.</p>
        ) : null}
      </DialogBody>

      <DialogActions className="mt-6">
        <Button plain onClick={closeNextPart}>
          Keep shopping
        </Button>
        {next ? (
          <Button outline href="/build" onClick={closeNextPart}>
            View build
          </Button>
        ) : (
          <Button href="/build" onClick={closeNextPart}>
            View build
          </Button>
        )}
      </DialogActions>
    </>
  )
}
