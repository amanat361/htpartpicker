/**
 * The mark: two tower speakers with a TV between them, which together read as an H. Drawn on a
 * 32 x 32 grid. The drivers are holes (fill-rule evenodd), so the background shows through.
 *
 * `scripts/icons.ts` draws the favicon and app icons from it. Run it after changing this file.
 */
const tower = (x: number, w: number) => {
  const r = 2.2
  return `M${x + r} 4h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${24 - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(24 - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`
}
const hole = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`

const TOWERS = tower(3, 7.5) + tower(21.5, 7.5)
const WOOFERS = hole(6.75, 21.8, 2.3) + hole(25.25, 21.8, 2.3)
const TWEETERS = hole(6.75, 9.4, 1.3) + hole(25.25, 9.4, 1.3)

export const MARK_SPEAKERS = TOWERS + WOOFERS + TWEETERS
/** For browser tabs: at 16px the tweeters would blur into gray. */
const MARK_SPEAKERS_SMALL = TOWERS + WOOFERS
export const MARK_SCREEN = { x: 12, y: 11.5, width: 8, height: 8, rx: 1.2 }

/** Brand colors as hex, for files that can't read the CSS tokens. The tile is --accent in light. */
const TILE = '#4f39f6'
export const MARK_SCREEN_COLOR = '#c6d2ff'

/** The mark on its indigo tile. `scale` is the mark's share of the tile. */
export function markTileSvg({ small = false, radius = 7.5, scale = 0.74 }: { small?: boolean; radius?: number; scale?: number } = {}): string {
  const at = +(16 - 16 * scale).toFixed(3)
  const s = MARK_SCREEN
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="${radius}" fill="${TILE}"/><g transform="translate(${at} ${at}) scale(${scale})"><path fill="#fff" fill-rule="evenodd" d="${small ? MARK_SPEAKERS_SMALL : MARK_SPEAKERS}"/><rect x="${s.x}" y="${s.y}" width="${s.width}" height="${s.height}" rx="${s.rx}" fill="${MARK_SCREEN_COLOR}"/></g></svg>`
}
