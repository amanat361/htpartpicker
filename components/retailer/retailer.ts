/**
 * Retailer identity for an offer: a clean display name, an optional note ("via ShopSavvy"), the
 * host it links to, and the self-hosted mark in /public/retailers when we have one. Pure, so the
 * browse model, product page and compare view all name a store the same way.
 *
 * Marks are each store's own site icon (apple-touch-icon or favicon), resized to 64px and served
 * from /retailers/<host>.png. Add a file there and list its host below to give a store a logo.
 */

/** Hosts with a mark in /public/retailers (file name is `${host}.png`). */
const MARK_HOSTS = new Set([
  'abt.com',
  'akiascreens.com',
  'amazon.com',
  'anthemav.com',
  'apple.com',
  'audioadvice.com',
  'audioadvisor.com',
  'audiolab.com',
  'awolvision.com',
  'bestbuy.com',
  'bhphotovideo.com',
  'bose.com',
  'bowerswilkins.com',
  'brandsmartusa.com',
  'buydirectny.com',
  'crutchfield.com',
  'datavision.com',
  'definitivetechnology.com',
  'denon.com',
  'direct.playstation.com',
  'electronicexpress.com',
  'emotiva.com',
  'epson.com',
  'hsuresearch.com',
  'klipsch.com',
  'lg.com',
  'listenup.com',
  'macys.com',
  'magnetaraudio.com',
  'marantz.com',
  'microsoft.com',
  'monoprice.com',
  'newegg.com',
  'nintendo.com',
  'outlawaudio.com',
  'paragonsns.com',
  'polkaudio.com',
  'projectorscreen.com',
  'qacoustics.com',
  'rel.net',
  'rythmikaudio.com',
  'safeandsoundhq.com',
  'samsclub.com',
  'samsung.com',
  'shop.avispl.com',
  'shop.elitescreens.com',
  'shop.hisense-usa.com',
  'shop.panasonic.com',
  'silverticketproducts.com',
  'sonos.com',
  'store.google.com',
  'svsound.com',
  'sweetwater.com',
  'target.com',
  'tmraudio.com',
  'us.formovie.com',
  'us.kef.com',
  'us.tcl.com',
  'us.valerion.com',
  'walmart.com',
  'worldwidestereo.com',
])

/**
 * Store names that arrive via an aggregator link (the URL points at the aggregator, not the store),
 * mapped to the store's own host so the mark is still the store's.
 */
const NAME_TO_HOST: Record<string, string> = {
  "macy's": 'macys.com',
  'electronic express': 'electronicexpress.com',
  'best buy': 'bestbuy.com',
  amazon: 'amazon.com',
  'b&h': 'bhphotovideo.com',
  crutchfield: 'crutchfield.com',
  walmart: 'walmart.com',
  target: 'target.com',
  "sam's club": 'samsclub.com',
  'world wide stereo': 'worldwidestereo.com',
  'worldwide stereo': 'worldwidestereo.com',
  abt: 'abt.com',
  'audio advice': 'audioadvice.com',
  'projectorscreen.com': 'projectorscreen.com',
  'audio advisor': 'audioadvisor.com',
  listenup: 'listenup.com',
  audiolab: 'audiolab.com',
  sweetwater: 'sweetwater.com',
  'avi-spl': 'shop.avispl.com',
  'tmr audio': 'tmraudio.com',
  'safe and sound hq': 'safeandsoundhq.com',
  'paragon sight & sound': 'paragonsns.com',
  newegg: 'newegg.com',
  datavision: 'datavision.com',
  'buy direct ny': 'buydirectny.com',
  'brandsmart usa': 'brandsmartusa.com',
  'awol vision': 'awolvision.com',
}

/**
 * A brand's own store, for rows that only carry the store name ("Manufacturer") and no link: the
 * browse table's best-price line.
 */
const BRAND_TO_HOST: Record<string, string> = {
  akia: 'akiascreens.com',
  anthem: 'anthemav.com',
  apple: 'apple.com',
  'awol vision': 'awolvision.com',
  bose: 'bose.com',
  'bowers & wilkins': 'bowerswilkins.com',
  'definitive technology': 'definitivetechnology.com',
  denon: 'denon.com',
  'elite screens': 'shop.elitescreens.com',
  emotiva: 'emotiva.com',
  epson: 'epson.com',
  formovie: 'us.formovie.com',
  google: 'store.google.com',
  hisense: 'shop.hisense-usa.com',
  'hsu research': 'hsuresearch.com',
  kef: 'us.kef.com',
  klipsch: 'klipsch.com',
  lg: 'lg.com',
  magnetar: 'magnetaraudio.com',
  marantz: 'marantz.com',
  microsoft: 'microsoft.com',
  monolith: 'monoprice.com',
  nintendo: 'nintendo.com',
  'outlaw audio': 'outlawaudio.com',
  panasonic: 'shop.panasonic.com',
  polk: 'polkaudio.com',
  'q acoustics': 'qacoustics.com',
  rel: 'rel.net',
  rythmik: 'rythmikaudio.com',
  samsung: 'samsung.com',
  'silver ticket': 'silverticketproducts.com',
  sonos: 'sonos.com',
  svs: 'svsound.com',
  tcl: 'us.tcl.com',
  valerion: 'us.valerion.com',
}

/** Spelling fixes so one store never shows under two names. */
const CANONICAL_NAME: Record<string, string> = {
  'worldwide stereo': 'World Wide Stereo',
}

export type RetailerInfo = {
  /** What to call the store: "Abt", "Klipsch" for a manufacturer's own shop. */
  name: string
  /** Extra context from the source ("seen Dec 1, 2026 via ShopSavvy"), muted next to the name. */
  note: string | null
  /** True when the offer is the brand's own store. */
  direct: boolean
  /** Host of the store, without www. */
  host: string | null
  /** /retailers/<host>.png, or null to show a monogram. */
  markSrc: string | null
}

export function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase()
  } catch {
    return null
  }
}

/** The host itself, or its registrable parent (shop.example.com -> example.com), when we have a mark. */
function markHost(host: string | null): string | null {
  if (!host) return null
  if (MARK_HOSTS.has(host)) return host
  const parent = host.split('.').slice(-2).join('.')
  return MARK_HOSTS.has(parent) ? parent : null
}

/**
 * Name, note and mark for one offer. `brand` names the store when the catalog lists it as
 * "Manufacturer" (the brand's own shop).
 */
export function retailerInfo(retailer: string, url: string | null | undefined, brand?: string): RetailerInfo {
  const m = retailer.trim().match(/^(.*?)\s*\((.+)\)\s*$/)
  let name = (m ? m[1] : retailer).trim()
  const note = m ? m[2].trim() : null
  const direct = name.toLowerCase() === 'manufacturer'
  if (direct) name = brand?.trim() || 'Manufacturer'
  name = CANONICAL_NAME[name.toLowerCase()] ?? name

  const linkHost = url ? hostOf(url) : null
  // An aggregator link (ShopSavvy) still gets the named store's mark.
  const named = direct ? BRAND_TO_HOST[name.toLowerCase()] : NAME_TO_HOST[name.toLowerCase()]
  const host = linkHost && markHost(linkHost) ? linkHost : (named ?? linkHost)
  const mh = markHost(host)
  return { name, note, direct, host, markSrc: mh ? `/retailers/${mh}.png` : null }
}

/** One or two letters for a store without a mark: "Audio Advice" -> "AA", "Abt" -> "A". */
export function monogram(name: string): string {
  const words = name.replace(/[^\p{L}\p{N}\s&]/gu, ' ').split(/\s+/).filter(Boolean)
  if (words.length === 0) return '?'
  if (words.length === 1) return words[0][0].toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}
