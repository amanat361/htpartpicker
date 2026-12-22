/**
 * What to choose after adding a part: the build's still-empty slots, in the
 * order the build list shows them (so "next" here is the amber "next" there).
 * Pure, so next-part-model.test.ts covers every layout without React.
 */
import { SLOTS, type Category, type Slot } from '@/lib/catalog/types'
import { chooseHref, chooseLabel, isMissing, slotCategories, slotRows, type BuildLine } from './model'

export type NextChoice = {
  slot: Slot
  /** "Choose a center speaker" */
  label: string
  /** Browse link that carries `?slot=`, so the next add lands in this slot. */
  href: string
  /** Other categories that fill the slot (a projector for Display). */
  alternatives: { category: Category; label: string; href: string }[]
  /** Speakers the layout wants here, when more than one ("4 speakers"). */
  speakers: number | null
}

export type NextParts = {
  /** Empty slots the layout calls for, first one is the suggestion. */
  missing: NextChoice[]
  /** Slots the layout calls for (filled or not). */
  total: number
  filled: number
  /** Filled slots whose every part is marked owned. */
  owned: number
  complete: boolean
}

/**
 * @param justAdded The slot a part was just added to. The build query can lag the add by a tick, so
 *   it counts as filled even before its line shows up.
 * @param isOwned Owned parts fill their slot like any other (they are in the build); they're only
 *   counted so the sheet can say "1 owned".
 */
export function nextParts(
  layout: string,
  lines: readonly BuildLine[],
  { justAdded, isOwned }: { justAdded?: Slot; isOwned?: (productId: string) => boolean } = {}
): NextParts {
  const { rows } = slotRows(layout, lines)
  const wanted = rows.filter((r) => !r.unused)
  const missing: NextChoice[] = []
  let owned = 0
  for (const row of wanted) {
    if (row.lines.length > 0) {
      if (isOwned && row.lines.every((l) => isOwned(l.product._id))) owned++
      continue
    }
    // Heights built into the fronts count as filled: there is nothing to choose.
    if (row.slot === justAdded || !isMissing(row)) continue
    const [first, ...rest] = slotCategories(row.slot)
    missing.push({
      slot: row.slot,
      label: chooseLabel(row.slot, first),
      href: chooseHref(row.slot, first),
      alternatives: rest.map((c) => ({ category: c, label: chooseLabel(row.slot, c), href: chooseHref(row.slot, c) })),
      speakers: SLOTS[row.slot].qtyIsSpeakers && row.target > 1 ? row.target : null,
    })
  }
  // Optional slots (amplifier, a 5.0's sub) don't count, even when one was just added; a
  // projector's screen joins the list once the build query returns the projector line.
  const total = wanted.length
  return { missing, total, filled: total - missing.length, owned, complete: missing.length === 0 }
}
