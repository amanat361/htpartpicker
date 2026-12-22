'use client'

/**
 * "Add to build" for tables, product pages and pickers.
 *
 * - Picks the slot from the product (a TV goes in Display, a tower in Front L/R).
 *   When a product fits more than one slot (a bookshelf speaker: front, center,
 *   surrounds, rears) a small menu asks, open slots first.
 * - Already in the current build: shows "In build" with a check; its menu
 *   views the build or removes the part.
 * - After adding: a toast says where it went, with "View build" (or "Undo"
 *   when it replaced another part).
 */
import * as Headless from '@headlessui/react'
import { Check, ChevronDown, Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { DropdownDescription, DropdownDivider, DropdownHeading, DropdownItem, DropdownLabel, DropdownMenu, DropdownSection } from '@/components/catalyst/dropdown'
import type { Id } from '@/convex/_generated/dataModel'
import { useCurrentBuild } from '@/hooks/useCurrentBuild'
import { resolveFinish } from '@/lib/catalog/finish'
import { neededSlotQty, parseLayout, speakerSlotQty, DEFAULT_LAYOUT, type HeightLine } from '@/lib/catalog/layout'
import { isSlot, SLOTS, slotsForProduct, type Slot } from '@/lib/catalog/types'
import { cn } from '@/lib/ui/cn'
import { BuildToastPortal, errorMessage, showBuildToast } from './build-toast'
import { announceAdded, NextPartHost } from './next-part'
import { SOUNDBAR_LAYOUT, type BuildWithLines } from './model'

/** What the button needs from a product row (lean or full rows both fit). */
export type AddableProduct = {
  _id: Id<'products'>
  category: string
  name: string
  specs: Record<string, unknown>
}

export type SlotChoice = {
  slot: Slot
  label: string
  /** What's there now in a single slot, which adding replaces. */
  replaces: string | null
  /** The layout uses this slot and it is empty. */
  open: boolean
  /** The layout's heights are all built into the speakers in the build. */
  covered: boolean
  /** The current build has this product in this slot. */
  inBuild: boolean
}

function roleOf(product: AddableProduct): string | null {
  const r = product.specs.role
  return typeof r === 'string' ? r : null
}

/** Whether the build's layout uses a slot. */
function layoutUses(layout: string, slot: Slot): boolean {
  if (layout === SOUNDBAR_LAYOUT) return ['display', 'screen', 'soundbar', 'subwoofer', 'source'].includes(slot)
  if (slot === 'soundbar') return false
  const p = parseLayout(layout)
  if (!p) return true
  const q = speakerSlotQty(p)
  if (slot in q) return q[slot as keyof typeof q] > 0 || slot === 'subwoofer'
  return true
}

/** Every height the layout has is built into the build's fronts, surrounds or rears. */
function heightsCovered(layout: string, lines: readonly HeightLine[]): boolean {
  const p = layout === SOUNDBAR_LAYOUT ? null : parseLayout(layout)
  return p !== null && p.heights > 0 && neededSlotQty(p, lines).height === 0
}

export type SlotPick = { slot: Slot | null; choices: SlotChoice[]; ambiguous: boolean; inBuild: boolean }

/**
 * The slots a product can go in for a build, best first: open slots the
 * layout uses, then filled ones, then slots the layout skips. Pure, so tables
 * can run it per row (the browse compatibility column uses it, so the slot it
 * checks is the slot "Add to build" picks).
 */
export function pickSlot(
  product: AddableProduct,
  build: { layout: string; lines: readonly (HeightLine & { product: { _id: string; name: string } })[] } | null | undefined,
  preferred?: Slot
): SlotPick {
  const fits = slotsForProduct({ category: product.category, speakerRole: roleOf(product) })
  const layout = build?.layout ?? DEFAULT_LAYOUT
  const lines = build?.lines ?? []
  const choices: SlotChoice[] = fits.map((slot) => {
    const here = lines.filter((l) => l.slot === slot)
    const inBuild = here.some((l) => l.product._id === product._id)
    const meta = SLOTS[slot]
    const covered = slot === 'height' && heightsCovered(layout, lines)
    return {
      slot,
      label: meta.label,
      replaces: !meta.multi && here[0] && !inBuild ? here[0].product.name : null,
      open: here.length === 0 && !covered && layoutUses(layout, slot),
      covered,
      inBuild,
    }
  })
  const rank = (c: SlotChoice) => (c.open ? 0 : layoutUses(layout, c.slot) ? 1 : 2)
  const ordered = [...choices].sort((a, b) => rank(a) - rank(b))
  const pinned = preferred !== undefined && fits.includes(preferred)
  return {
    slot: pinned ? preferred : (ordered[0]?.slot ?? null),
    choices: ordered,
    ambiguous: !pinned && fits.length > 1,
    inBuild: choices.some((c) => c.inBuild),
  }
}

/** `pickSlot` for the viewer's current build. */
export function useSlotForProduct(
  product: AddableProduct,
  preferred?: Slot
): SlotPick & { build: BuildWithLines | null | undefined } {
  const { build } = useCurrentBuild()
  return useMemo(() => ({ ...pickSlot(product, build, preferred), build }), [build, product, preferred])
}

/**
 * The `?slot=` the build list's "Choose a ..." links put on the browse URL.
 * Read after mount from window.location (no useSearchParams, so the browse
 * page's static shell needs no Suspense boundary for it).
 */
function useUrlSlot(): Slot | undefined {
  const [slot, setSlot] = useState<Slot | undefined>(undefined)
  useEffect(() => {
    try {
      const s = new URLSearchParams(window.location.search).get('slot')
      if (s && isSlot(s)) setSlot(s)
    } catch {
      // No URL to read: pick the slot from the product.
    }
  }, [])
  return slot
}

const sizes = {
  sm: 'h-8 gap-1.5 px-2.5 text-[0.8125rem]/5 *:data-[slot=icon]:size-3.5',
  md: 'h-10 gap-2 px-3.5 text-sm/6 *:data-[slot=icon]:size-4',
}

const solid =
  'border-[color-mix(in_oklch,var(--color-accent)_70%,black)] bg-accent text-accent-fg shadow-card hover:bg-accent-hover data-open:bg-accent-hover'
const inBuildStyle = 'border-border-strong bg-ok-soft text-ok hover:bg-ok/20 data-open:bg-ok/20'

/**
 * Row variant (tables, compare columns): many per screen, so it stays neutral and the page keeps
 * one primary. Amber shows only on hover/focus and once the part is in the build ("Added").
 */
const rowIdle =
  'border-border-strong bg-panel text-fg-muted shadow-card hover:border-accent/60 hover:text-accent-ink focus-visible:border-accent/60 focus-visible:text-accent-ink data-open:border-accent/60 data-open:text-accent-ink'
const rowAdded = 'border-accent/45 bg-accent-soft text-accent-ink hover:border-accent/70 data-open:border-accent/70'

export function AddToBuildButton({
  product,
  slot: slotProp,
  finish,
  size = 'md',
  variant = size === 'sm' ? 'row' : 'primary',
  className,
}: {
  product: AddableProduct
  slot?: Slot
  /** The finish on show (product page), added with the part. */
  finish?: string
  size?: 'sm' | 'md'
  /** `primary` is the solid amber action (product page); `row` is the quiet control for lists. */
  variant?: 'primary' | 'row'
  className?: string
}) {
  const router = useRouter()
  const urlSlot = useUrlSlot()
  const preferred = slotProp ?? urlSlot
  const current = useCurrentBuild()
  const { slot, choices, ambiguous, inBuild, build } = useSlotForProduct(product, preferred)
  const [busy, setBusy] = useState(false)

  const row = variant === 'row'
  const idle = row ? rowIdle : solid
  const added = row ? rowAdded : inBuildStyle
  const addedLabel = row ? 'Added' : 'In build'
  const base = cn(
    'relative inline-flex shrink-0 items-center justify-center rounded-lg border font-semibold whitespace-nowrap transition-[background-color,border-color,color,scale] duration-150 ease-out active:scale-[0.98]',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60',
    '*:data-[slot=icon]:shrink-0',
    sizes[size],
    className
  )

  async function addTo(target: Slot) {
    if (busy) return
    const meta = SLOTS[target]
    const previous = !meta.multi ? build?.lines.find((l) => l.slot === target) : undefined
    setBusy(true)
    try {
      await current.add(target, product._id, undefined, finish)
      if (previous && previous.product._id !== product._id) {
        const old = previous
        showBuildToast({
          message: `Replaced ${old.product.name} in ${meta.label}`,
          action: {
            label: 'Undo',
            onClick: () => {
              void current.add(target, old.product._id, old.qty, old.finish).catch((e: unknown) => {
                showBuildToast({ message: errorMessage(e), tone: 'err' })
              })
            },
          },
        })
      } else {
        announceAdded({ slot: target, productName: product.name })
      }
    } catch (e) {
      showBuildToast({ message: errorMessage(e, 'Couldn’t add that part. Try again.'), tone: 'err' })
    } finally {
      setBusy(false)
    }
  }

  const lineIn = (target: Slot) => build?.lines.find((l) => l.slot === target && l.product._id === product._id)

  async function changeFinish(target: Slot, name: string) {
    try {
      await current.setFinish(target, product._id, name)
      showBuildToast({ message: `Changed ${SLOTS[target].label} to ${name}` })
    } catch (e) {
      showBuildToast({ message: errorMessage(e), tone: 'err' })
    }
  }

  async function removeFrom(target: Slot) {
    // Undo puts back the same quantity and finish (six heights come back as six, not the layout default).
    const line = lineIn(target)
    try {
      await current.remove(target, product._id)
      showBuildToast({
        message: `Removed from ${SLOTS[target].label}`,
        action: {
          label: 'Undo',
          onClick: () => {
            void current.add(target, product._id, line?.qty, line?.finish).catch((e: unknown) => {
              showBuildToast({ message: errorMessage(e), tone: 'err' })
            })
          },
        },
      })
    } catch (e) {
      showBuildToast({ message: errorMessage(e), tone: 'err' })
    }
  }

  if (slot === null) return null

  // Simple case: one slot and not in the build yet.
  if (!ambiguous && !inBuild) {
    return (
      <>
        <button
          type="button"
          disabled={busy}
          onClick={() => void addTo(slot)}
          aria-label={size === 'sm' ? `Add ${product.name} to build` : undefined}
          className={cn(base, idle)}
        >
          <Plus data-slot="icon" aria-hidden="true" strokeWidth={2.25} />
          {size === 'sm' ? 'Add' : 'Add to build'}
        </button>
        <BuildToastPortal />
        <NextPartHost />
      </>
    )
  }

  const inSlots = choices.filter((c) => c.inBuild)
  const other = choices.filter((c) => !c.inBuild)
  /** Slots holding this part in another finish than the one on show. */
  const refinish = finish ? inSlots.filter((c) => resolveFinish(lineIn(c.slot)?.product ?? {}, lineIn(c.slot)?.finish).name !== finish) : []

  return (
    <>
      <Headless.Menu>
        <Headless.MenuButton
          disabled={busy}
          aria-label={size === 'sm' ? `${inBuild ? 'In build' : 'Add to build'}: ${product.name}` : undefined}
          className={cn(base, inBuild ? added : idle)}
        >
          {inBuild ? (
            <Check data-slot="icon" aria-hidden="true" strokeWidth={2.5} />
          ) : (
            <Plus data-slot="icon" aria-hidden="true" strokeWidth={2.25} />
          )}
          {inBuild ? addedLabel : size === 'sm' ? 'Add' : 'Add to build'}
          <ChevronDown data-slot="icon" aria-hidden="true" strokeWidth={2} className="-mr-0.5 opacity-70" />
        </Headless.MenuButton>
        <DropdownMenu anchor="bottom end" className="min-w-56">
          {inSlots.length > 0 && (
            <DropdownSection>
              <DropdownItem onClick={() => router.push('/build')}>
                <DropdownLabel>View build</DropdownLabel>
              </DropdownItem>
              {refinish.map((c) => (
                <DropdownItem key={`fn-${c.slot}`} onClick={() => void changeFinish(c.slot, finish!)}>
                  <DropdownLabel>
                    Change {c.label} to {finish}
                  </DropdownLabel>
                </DropdownItem>
              ))}
              {inSlots.map((c) => (
                <DropdownItem key={`rm-${c.slot}`} onClick={() => void removeFrom(c.slot)}>
                  <DropdownLabel>Remove from {c.label}</DropdownLabel>
                </DropdownItem>
              ))}
            </DropdownSection>
          )}
          {inSlots.length > 0 && other.length > 0 && <DropdownDivider />}
          {other.length > 0 && (
            <DropdownSection>
              <DropdownHeading>{inBuild ? 'Also add to' : 'Add to'}</DropdownHeading>
              {other.map((c) => (
                <DropdownItem key={c.slot} onClick={() => void addTo(c.slot)}>
                  <DropdownLabel>{c.label}</DropdownLabel>
                  <DropdownDescription>
                    {c.replaces ? `Replaces ${c.replaces}` : c.open ? 'Empty' : SLOTS[c.slot].multi ? 'Adds another' : c.covered ? 'Already built into your speakers' : 'Not in this layout'}
                  </DropdownDescription>
                </DropdownItem>
              ))}
            </DropdownSection>
          )}
        </DropdownMenu>
      </Headless.Menu>
      <BuildToastPortal />
      <NextPartHost />
    </>
  )
}
