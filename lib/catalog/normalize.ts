/**
 * Normalize obvious slips in researcher-written catalog rows before strict
 * validation: numbers written as strings ("120 W", "$1,299"), enum casing and
 * spelling ("Mini LED" -> "Mini-LED", "Floorstanding" -> "tower"), yes/no
 * strings for booleans, and missing nullable fields (-> null).
 *
 * Every change is recorded as a note so the report shows what was touched.
 * Anything that can't be fixed confidently is left as is for the schema to
 * reject.
 */
import type { z } from "zod";
import { SPEC_SCHEMAS } from "./schemas";
import { TIERS, isCategory } from "./types";

export type NormalizeNote = { path: string; from: unknown; to: unknown };

type Def = {
  type: string;
  innerType?: z.ZodType;
  element?: z.ZodType;
  entries?: Record<string, string>;
  shape?: Record<string, z.ZodType>;
};

function defOf(schema: z.ZodType): Def {
  return (schema as unknown as { _zod: { def: Def } })._zod.def;
}

/** Lowercase, "+" spelled out, everything but letters/digits dropped. */
function loose(s: string): string {
  return s.toLowerCase().replace(/\+/g, "plus").replace(/[^a-z0-9]/g, "");
}

/** Extra spellings researchers use, keyed by loose() form. */
const ENUM_SYNONYMS: Record<string, string> = {
  // speaker roles
  floorstanding: "tower",
  floorstander: "tower",
  floorstand: "tower",
  standmount: "bookshelf",
  monitor: "bookshelf",
  satellite: "satellite-pack",
  satellites: "satellite-pack",
  satellitespeakers: "satellite-pack",
  atmos: "atmos-module",
  atmosenabled: "atmos-module",
  dolbyatmosmodule: "atmos-module",
  atmoselevation: "atmos-module",
  elevation: "height",
  ceiling: "in-ceiling",
  inceilingspeaker: "in-ceiling",
  wall: "in-wall",
  dipole: "surround",
  bipole: "surround",
  // panels
  miniledqled: "Mini-LED",
  qdmini: "Mini-LED",
  woled: "OLED",
  qdoled: "QD-OLED",
  microrgbled: "Micro RGB",
  // resolutions
  uhd: "4K",
  "4kuhd": "4K",
  "2160p": "4K",
  "3840x2160": "4K",
  fhd: "1080p",
  fullhd: "1080p",
  "1920x1080": "1080p",
  "2560x1440": "1440p",
  // projector light
  laserphosphor: "Laser",
  rgblaser: "Laser",
  triplelaser: "Laser",
  lamplaser: "Hybrid",
  laserled: "Hybrid",
  // screens
  "169": "16:9",
  "2351": "2.35:1",
  "2401": "2.35:1",
  "239": "2.35:1",
  "2391": "2.35:1",
  "43": "4:3",
  mattewhite: "Matte White",
  white: "Matte White",
  gray: "Grey",
  greymatte: "Grey",
  graymatte: "Grey",
  clr: "CLR/UST ALR",
  ustalr: "CLR/UST ALR",
  clralr: "CLR/UST ALR",
  ambientlightrejecting: "ALR",
  at: "Acoustically Transparent",
  acoustic: "Acoustically Transparent",
  fixed: "Fixed Frame",
  fixedframe: "Fixed Frame",
  electric: "Motorized",
  motorised: "Motorized",
  manual: "Manual Pull-down",
  pulldown: "Manual Pull-down",
  floorrising: "Floor Rising",
  floorpullup: "Floor Rising",
  tripod: "Portable",
  // receivers
  avreceiver: "AVR",
  receiver: "AVR",
  processor: "Processor",
  avprocessor: "Processor",
  preamp: "Processor",
  prepro: "Processor",
  preprocessor: "Processor",
  // amps
  classab: "AB",
  classd: "D",
  classg: "G",
  classh: "H",
  rcaxlr: "RCA+XLR",
  rcaandxlr: "RCA+XLR",
  xlrrca: "RCA+XLR",
  balanced: "XLR",
  unbalanced: "RCA",
  // subs
  closed: "Sealed",
  acousticsuspension: "Sealed",
  bassreflex: "Ported",
  vented: "Ported",
  passiveradiators: "Passive Radiator",
  dualpassiveradiator: "Passive Radiator",
  // sources
  streamingplayer: "Streamer",
  streamingdevice: "Streamer",
  mediaplayer: "Streamer",
  bluray: "Disc Player",
  blurayplayer: "Disc Player",
  "4kblurayplayer": "Disc Player",
  uhdblurayplayer: "Disc Player",
  discplayer: "Disc Player",
  gameconsole: "Console",
  // hdr
  dolbyvisionhdr: "Dolby Vision",
  dv: "Dolby Vision",
  hdr10plusadaptive: "HDR10+",
  // tiers
  entry: "budget",
  entrylevel: "budget",
  value: "budget",
  midrange: "mid",
  middle: "mid",
  highend: "premium",
  upper: "premium",
  reference: "flagship",
  // sold as
  each: "single",
  one: "single",
  pr: "pair",
  set: "pair",
};

function matchEnum(raw: string, options: readonly string[]): string | null {
  if (options.includes(raw)) return raw;
  const l = loose(raw);
  for (const o of options) {
    if (loose(o) === l) return o;
  }
  const syn = ENUM_SYNONYMS[l];
  if (syn !== undefined && options.includes(syn)) return syn;
  return null;
}

const NULLISH_STRINGS = new Set(["", "null", "n/a", "na", "none", "unknown", "-", "tbd", "?"]);

function parseNumber(raw: string): number | null {
  const cleaned = raw.replace(/[$,\s]/g, "");
  const m = /^-?\d+(?:\.\d+)?/.exec(cleaned);
  if (!m) return null;
  const n = Number(m[0]);
  if (!Number.isFinite(n)) return null;
  // "1.5 kHz" style
  if (/^-?\d+(?:\.\d+)?khz$/i.test(cleaned)) return n * 1000;
  return n;
}

function parseBool(raw: string): boolean | null {
  const l = raw.trim().toLowerCase();
  if (["yes", "y", "true", "1", "included", "built-in", "builtin"].includes(l)) return true;
  if (["no", "n", "false", "0", "none", "not included"].includes(l)) return false;
  return null;
}

/**
 * Coerce `value` toward `schema`. Returns the possibly-changed value; pushes a
 * note for every change.
 */
function coerce(
  schema: z.ZodType,
  value: unknown,
  path: string,
  notes: NormalizeNote[],
): unknown {
  let def = defOf(schema);
  let nullable = false;
  // Unwrap nullable/optional/default wrappers.
  while (
    (def.type === "nullable" || def.type === "optional" || def.type === "default") &&
    def.innerType
  ) {
    if (def.type === "nullable" || def.type === "optional") nullable = true;
    def = defOf(def.innerType);
  }

  if (value === undefined && nullable) {
    notes.push({ path, from: undefined, to: null });
    return null;
  }
  if (typeof value === "string" && nullable && NULLISH_STRINGS.has(value.trim().toLowerCase())) {
    notes.push({ path, from: value, to: null });
    return null;
  }
  if (value === null) return value;

  switch (def.type) {
    case "number": {
      if (typeof value === "string") {
        const n = parseNumber(value);
        if (n !== null) {
          notes.push({ path, from: value, to: n });
          return n;
        }
      }
      return value;
    }
    case "boolean": {
      if (typeof value === "string") {
        const b = parseBool(value);
        if (b !== null) {
          notes.push({ path, from: value, to: b });
          return b;
        }
      }
      if (value === 1 || value === 0) {
        notes.push({ path, from: value, to: value === 1 });
        return value === 1;
      }
      return value;
    }
    case "enum": {
      if (typeof value === "string" && def.entries) {
        const options = Object.values(def.entries);
        const m = matchEnum(value, options);
        if (m !== null && m !== value) {
          notes.push({ path, from: value, to: m });
          return m;
        }
      }
      return value;
    }
    case "string": {
      if (typeof value === "number") {
        notes.push({ path, from: value, to: String(value) });
        return String(value);
      }
      if (typeof value === "string" && value !== value.trim()) {
        notes.push({ path, from: value, to: value.trim() });
        return value.trim();
      }
      return value;
    }
    case "array": {
      if (!def.element) return value;
      let arr: unknown[];
      if (typeof value === "string") {
        arr = value
          .split(/[,;/]/)
          .map((s) => s.trim())
          .filter((s) => s.length > 0);
        notes.push({ path, from: value, to: arr });
      } else if (Array.isArray(value)) {
        arr = value;
      } else {
        return value;
      }
      const element = def.element;
      const out = arr.map((item, i) => coerce(element, item, `${path}[${i}]`, notes));
      // Drop exact duplicates (e.g. two HDR10 after normalizing).
      const deduped = out.filter(
        (item, i) => typeof item !== "string" || out.indexOf(item) === i,
      );
      if (deduped.length !== out.length) {
        notes.push({ path, from: out, to: deduped });
      }
      return deduped;
    }
    case "object": {
      if (value === null || typeof value !== "object" || Array.isArray(value) || !def.shape) {
        return value;
      }
      const obj = { ...(value as Record<string, unknown>) };
      for (const [key, fieldSchema] of Object.entries(def.shape)) {
        obj[key] = coerce(fieldSchema, obj[key], path ? `${path}.${key}` : key, notes);
        if (obj[key] === undefined) delete obj[key];
      }
      return obj;
    }
    default:
      return value;
  }
}

/**
 * Normalize one raw catalog row. `expectedCategory` (from the file name) fills
 * a missing category.
 */
export function normalizeRow(
  raw: unknown,
  expectedCategory?: string,
): { row: unknown; notes: NormalizeNote[] } {
  const notes: NormalizeNote[] = [];
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    return { row: raw, notes };
  }
  const row: Record<string, unknown> = { ...(raw as Record<string, unknown>) };

  // category
  if (row.category === undefined && expectedCategory !== undefined) {
    notes.push({ path: "category", from: undefined, to: expectedCategory });
    row.category = expectedCategory;
  } else if (typeof row.category === "string" && !isCategory(row.category)) {
    const l = row.category.trim().toLowerCase();
    const fixed =
      l === "tvs" ? "tv" : l.endsWith("s") && isCategory(l.slice(0, -1)) ? l.slice(0, -1) : l;
    if (isCategory(fixed)) {
      notes.push({ path: "category", from: row.category, to: fixed });
      row.category = fixed;
    }
  }

  // slug / family: trim + lowercase
  for (const key of ["slug", "family"] as const) {
    const v = row[key];
    if (typeof v === "string") {
      const fixed = v.trim().toLowerCase();
      if (fixed !== v) {
        notes.push({ path: key, from: v, to: fixed });
        row[key] = fixed;
      }
    }
  }
  if (row.family === undefined || row.family === "") {
    notes.push({ path: "family", from: row.family, to: null });
    row.family = null;
  }

  // simple top-level numbers
  for (const key of ["releaseYear", "msrp"] as const) {
    const v = row[key];
    if (typeof v === "string") {
      const n = NULLISH_STRINGS.has(v.trim().toLowerCase()) ? null : parseNumber(v);
      if (n !== null || key === "msrp") {
        notes.push({ path: key, from: v, to: n });
        row[key] = n;
      }
    } else if (v === undefined && key === "msrp") {
      notes.push({ path: key, from: undefined, to: null });
      row[key] = null;
    }
  }

  for (const key of ["productUrl", "imageUrl"] as const) {
    const v = row[key];
    if (v === undefined || (typeof v === "string" && NULLISH_STRINGS.has(v.trim().toLowerCase()))) {
      notes.push({ path: key, from: v, to: null });
      row[key] = null;
    }
  }

  if (row.prices === undefined || row.prices === null) {
    notes.push({ path: "prices", from: row.prices, to: [] });
    row.prices = [];
  } else if (Array.isArray(row.prices)) {
    row.prices = row.prices.map((p, i) => {
      if (p && typeof p === "object" && typeof (p as { price?: unknown }).price === "string") {
        const price = parseNumber((p as { price: string }).price);
        if (price !== null) {
          notes.push({ path: `prices[${i}].price`, from: (p as { price: string }).price, to: price });
          return { ...p, price };
        }
      }
      return p;
    });
  }

  if (typeof row.priceCheckedAt === "string" && /^\d{4}-\d{2}-\d{2}T/.test(row.priceCheckedAt)) {
    const d = row.priceCheckedAt.slice(0, 10);
    notes.push({ path: "priceCheckedAt", from: row.priceCheckedAt, to: d });
    row.priceCheckedAt = d;
  }

  if (row.highlights === undefined) {
    notes.push({ path: "highlights", from: undefined, to: [] });
    row.highlights = [];
  }

  if (typeof row.tier === "string") {
    const m = matchEnum(row.tier, TIERS);
    if (m !== null && m !== row.tier) {
      notes.push({ path: "tier", from: row.tier, to: m });
      row.tier = m;
    }
  }

  if (isCategory(row.category)) {
    row.specs = coerce(SPEC_SCHEMAS[row.category], row.specs, "specs", notes);
  }

  return { row, notes };
}
