/**
 * Reads a speaker's `drivers` spec ("2x 6.5\" woofer, 5\" midrange, 1\" dome tweeter") into the
 * front-baffle drivers the product art draws. Sizes are nominal inches. Up-firing, passive and
 * bundled-subwoofer drivers are left out: they are not on the front of the speaker.
 */
export type BaffleDrivers = {
  /** Bass and mid/bass drivers, largest first. */
  woofers: number[]
  /** Dedicated midranges. */
  mids: number[]
  /** Tweeter dome size, null when none is listed. */
  tweeter: number | null
  /** The tweeter sits in the middle of the first midrange (or woofer): KEF Uni-Q style. */
  coaxial: boolean
}

const MM_PER_IN = 25.4
const MAX_PER_KIND = 4

export function parseDrivers(text: unknown): BaffleDrivers {
  const out: BaffleDrivers = { woofers: [], mids: [], tweeter: null, coaxial: false }
  if (typeof text !== 'string' || text.trim() === '') return out
  out.coaxial = /coaxial|uni-q/i.test(text)

  // One part per driver kind: split on commas and "plus"/"with" joins, drop parentheticals.
  const parts = text
    .replace(/\([^)]*\)/g, '')
    .split(/,|\bplus\b|\bwith\b/i)
    .map((p) => p.trim())
    .filter(Boolean)

  for (const part of parts) {
    if (/up-?firing|subwoofer|passive|radiator|super tweeter|satellite/i.test(part)) continue
    const size = /(\d+(?:\.\d+)?)\s*(?:"|in\b|inch|(mm))/i.exec(part)
    if (!size) continue
    const inches = size[2] ? Number(size[1]) / MM_PER_IN : Number(size[1])
    if (!Number.isFinite(inches) || inches <= 0 || inches > 18) continue
    const count = Math.min(MAX_PER_KIND, Number(/(\d+)\s*x\b/i.exec(part)?.[1] ?? 1) || 1)

    if (/tweeter/i.test(part)) {
      out.tweeter ??= Math.min(inches, 2)
    } else if (/mid(?!.?bass)(range)?/i.test(part) && !/woofer|bass/i.test(part)) {
      for (let i = 0; i < count; i++) out.mids.push(inches)
    } else {
      for (let i = 0; i < count; i++) out.woofers.push(inches)
    }
  }
  out.woofers.sort((a, b) => b - a)
  return out
}
