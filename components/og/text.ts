/**
 * Text measuring for the social cards. Satori wraps but can't clamp to a number of lines without
 * cutting a word, so lines are broken here with the font's real advance widths (read from the TTF)
 * and drawn one by one.
 */

export type Measure = (text: string, size: number, letterSpacing?: number) => number

/** Advance widths of a TrueType font (cmap format 4). Unknown characters count as one em. */
export function measureWith(ttf: Buffer): Measure {
  const tables = new Map<string, number>()
  for (let i = 0; i < ttf.readUInt16BE(4); i++) {
    const at = 12 + i * 16
    tables.set(ttf.toString('latin1', at, at + 4), ttf.readUInt32BE(at + 8))
  }
  const unitsPerEm = ttf.readUInt16BE(tables.get('head')! + 18)
  const hMetrics = ttf.readUInt16BE(tables.get('hhea')! + 34)
  const hmtx = tables.get('hmtx')!
  const cmap = tables.get('cmap')!

  const glyphs = new Map<number, number>()
  for (let i = 0; i < ttf.readUInt16BE(cmap + 2); i++) {
    const sub = cmap + ttf.readUInt32BE(cmap + 4 + i * 8 + 4)
    if (ttf.readUInt16BE(sub) !== 4) continue
    const segX2 = ttf.readUInt16BE(sub + 6)
    for (let s = 0; s < segX2; s += 2) {
      const end = ttf.readUInt16BE(sub + 14 + s)
      const start = ttf.readUInt16BE(sub + 16 + segX2 + s)
      const delta = ttf.readUInt16BE(sub + 16 + segX2 * 2 + s)
      const rangeAt = sub + 16 + segX2 * 3 + s
      const range = ttf.readUInt16BE(rangeAt)
      for (let c = start; c <= end && c !== 0xffff; c++) {
        const raw = range === 0 ? c : ttf.readUInt16BE(rangeAt + range + (c - start) * 2)
        if (raw !== 0) glyphs.set(c, (raw + delta) & 0xffff)
      }
    }
    break
  }

  return (text, size, letterSpacing = 0) => {
    let units = 0
    let count = 0
    for (const ch of text) {
      const g = glyphs.get(ch.codePointAt(0)!)
      units += g === undefined ? unitsPerEm : ttf.readUInt16BE(hmtx + Math.min(g, hMetrics - 1) * 4)
      count++
    }
    return (units / unitsPerEm) * size + count * letterSpacing
  }
}

/**
 * Break text into at most `max` lines that fit `width`. Text that doesn't fit ends in "…" after a
 * whole word. A single word wider than the line breaks after a hyphen or slash if it has one, else
 * wherever it must.
 */
export function wrapText(text: string, max: number, fits: (line: string) => boolean): { lines: string[]; clean: boolean } {
  if (text.trim() === '') return { lines: [], clean: true }
  let clean = true
  const words = text
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .flatMap((word) => {
      if (fits(word)) return [word]
      clean = false
      const pieces: string[] = []
      let rest = word
      while (!fits(rest)) {
        const chars = [...rest]
        let n = chars.length - 1
        while (n > 1 && !fits(chars.slice(0, n).join(''))) n--
        const head = chars.slice(0, n).join('')
        const soft = Math.max(head.lastIndexOf('-'), head.lastIndexOf('/')) + 1
        const cut = soft > 1 ? soft : head.length
        pieces.push(rest.slice(0, cut))
        rest = rest.slice(cut)
        if (chars.length <= 1) break
      }
      return rest ? [...pieces, rest] : pieces
    })

  const lines: string[] = []
  for (const word of words) {
    const joined = lines.length > 0 ? `${lines[lines.length - 1]} ${word}` : word
    if (lines.length > 0 && fits(joined)) {
      lines[lines.length - 1] = joined
    } else if (lines.length < max) {
      lines.push(word)
    } else {
      const kept = lines[max - 1]!.split(' ')
      // Leave no dangling joiner before the ellipsis ("Wi-Fi +…").
      while (kept.length > 1 && (!fits(`${kept.join(' ')}…`) || /^[^\p{L}\p{N}]+$/u.test(kept[kept.length - 1]!))) kept.pop()
      let last = kept.join(' ')
      while (last.length > 1 && !fits(`${last}…`)) last = last.slice(0, -1) // one unbroken word
      lines[max - 1] = `${last}…`
      return { lines, clean: false }
    }
  }
  return { lines, clean }
}
