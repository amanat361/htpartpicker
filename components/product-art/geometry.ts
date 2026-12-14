/**
 * Real-world proportions for the product art, in inches. Pure functions, so the drawing code stays
 * declarative and the numbers are unit-tested. Every value falls back to a typical size for the
 * category when the spec is missing; required spec keys (screen diagonal, sub driver size...) are
 * what make a drawing specific to the product.
 */

export type Size = { w: number; h: number }

const ASPECT_RATIO: Record<string, number> = { '16:9': 16 / 9, '2.35:1': 2.35, '4:3': 4 / 3 }

export function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null
}

export function str(v: unknown): string | null {
  return typeof v === 'string' && v.length > 0 ? v : null
}

/** Viewing area of a projector screen, from its listed width/height or its diagonal and aspect. */
export function screenArea(specs: Record<string, unknown>): Size | null {
  const ratio = ASPECT_RATIO[str(specs.aspect) ?? '16:9'] ?? 16 / 9
  const w = num(specs.widthIn)
  const h = num(specs.heightIn)
  // Trust listed dimensions only when they agree with the aspect (some rows list the case size).
  if (w && h && Math.abs(w / h - ratio) / ratio < 0.08) return { w, h }
  const d = num(specs.diagonalIn)
  if (!d) return null
  const height = d / Math.sqrt(ratio * ratio + 1)
  return { w: height * ratio, h: height }
}

/** A TV panel: listed width/height when they look like a panel, else 16:9 from the diagonal. */
export function tvPanel(specs: Record<string, unknown>): Size | null {
  const w = num(specs.widthIn)
  const h = num(specs.heightIn)
  if (w && h && w / h > 1.5 && w / h < 2) return { w, h }
  const d = num(specs.sizeIn)
  if (!d) return null
  const height = d / Math.sqrt((16 / 9) ** 2 + 1)
  return { w: height * (16 / 9), h: height }
}

/**
 * A subwoofer's front face. Listed width/height when they can hold the driver(s), else a cabinet
 * built around them: the driver plus a margin, taller for dual drivers and for front ports.
 */
export function subCabinet(specs: Record<string, unknown>): Size & { driver: number; count: number } | null {
  const driver = num(specs.driverIn)
  if (!driver) return null
  const count = Math.min(2, Math.max(1, Math.round(num(specs.driverCount) ?? 1)))
  const ported = str(specs.enclosure) === 'Ported'
  const w = num(specs.widthIn)
  const h = num(specs.heightIn)
  if (w && h && w >= driver * 1.05 && h >= driver * count * 1.05) return { w, h, driver, count }
  const width = driver * 1.32 + 1.5
  const height = driver * count * 1.18 + (count - 1) * 1 + 1.5 + (ported ? driver * 0.38 : 0)
  return { w: width, h: Math.max(height, width * 0.96), driver, count }
}

/** Typical front faces for speakers without listed dimensions. */
export const SPEAKER_DEFAULTS: Record<string, Size> = {
  tower: { w: 8, h: 40 },
  bookshelf: { w: 7, h: 12.5 },
  center: { w: 20, h: 7 },
  surround: { w: 7, h: 10.5 },
  height: { w: 7, h: 11 },
  'atmos-module': { w: 7, h: 7 },
  'in-ceiling': { w: 9.5, h: 9.5 },
  'in-wall': { w: 8.5, h: 13 },
  'satellite-pack': { w: 6.4, h: 10 },
}

export function speakerBox(specs: Record<string, unknown>): Size & { role: string } {
  const role = str(specs.role) ?? 'bookshelf'
  const fallback = SPEAKER_DEFAULTS[role] ?? SPEAKER_DEFAULTS.bookshelf!
  let w = num(specs.widthIn) ?? fallback.w
  let h = num(specs.heightIn) ?? fallback.h
  // A center lies on its side; a tower stands. Swap rows that list them the other way round.
  if (role === 'center' && h > w) [w, h] = [h, w]
  if (role === 'tower' && w > h) [w, h] = [h, w]
  if (role === 'in-ceiling') h = w
  return { w, h, role }
}

/** A rack-width chassis: listed width/height, else 17 in wide and as tall as the class usually is. */
export function chassis(specs: Record<string, unknown>, fallbackH: number): Size {
  const w = num(specs.widthIn) ?? 17
  const h = num(specs.heightIn) ?? fallbackH
  return w / h > 1.4 ? { w, h } : { w: 17, h: fallbackH }
}

/** Evenly spaced centers for n items across [from, to]. */
export function spread(n: number, from: number, to: number): number[] {
  if (n <= 0) return []
  if (n === 1) return [(from + to) / 2]
  const step = (to - from) / (n - 1)
  return Array.from({ length: n }, (_, i) => from + step * i)
}
