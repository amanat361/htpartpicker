/**
 * Photo overlays (data/photos/*.json, docs/photos-brief.md): photos, finishes and missing sizes
 * researched apart from the catalog rows, merged in by scripts/catalog-files.ts before the rows
 * are validated. Pure. A bad value is skipped with a warning, so an overlay can never make a
 * catalog row invalid or stop a script.
 */
import type { Finish } from "./finish";
import { SPEC_SCHEMAS, httpUrl } from "./schemas";
import { isCategory } from "./types";

export type PhotoOverlay = {
  imageUrl?: string;
  finishes?: Finish[];
  dims?: Partial<Record<(typeof DIM_KEYS)[number], number>>;
};

export type OverlaySet = { overlays: Map<string, PhotoOverlay>; warnings: string[] };

const DIM_KEYS = ["widthIn", "heightIn", "depthIn"] as const;

type Json = Record<string, unknown>;
const isObject = (x: unknown): x is Json => x !== null && typeof x === "object" && !Array.isArray(x);
const isUrl = (x: unknown): x is string => httpUrl().safeParse(x).success;

/** "#ABC" or "#aabbcc" to "#aabbcc"; null when it isn't a hex colour. */
function cleanHex(x: unknown): string | null {
  if (typeof x !== "string") return null;
  const h = x.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(h)) return h;
  return /^#[0-9a-f]{3}$/.test(h) ? `#${h.slice(1).replace(/./g, "$&$&")}` : null;
}

/** Read overlay files. When two files list a product, the later one's keys win. */
export function parseOverlays(files: { file: string; content: string }[]): OverlaySet {
  const overlays = new Map<string, PhotoOverlay>();
  const warnings: string[] = [];

  for (const { file, content } of files) {
    let data: unknown;
    try {
      data = JSON.parse(content);
    } catch {
      warnings.push(`${file}: not valid JSON, skipped`);
      continue;
    }
    if (!isObject(data)) {
      warnings.push(`${file}: expected an object keyed by product slug, skipped`);
      continue;
    }
    for (const [slug, raw] of Object.entries(data)) {
      const warn = (message: string) => warnings.push(`${file}: ${slug}: ${message}`);
      if (!isObject(raw)) {
        warn("not an object, skipped");
        continue;
      }
      const out: PhotoOverlay = {};

      if (isUrl(raw.imageUrl)) out.imageUrl = raw.imageUrl;
      else if (raw.imageUrl != null) warn("bad imageUrl, skipped");

      if (Array.isArray(raw.finishes)) {
        const finishes: Finish[] = [];
        const seen = new Set<string>();
        for (const f of raw.finishes as unknown[]) {
          const name = isObject(f) && typeof f.name === "string" ? f.name.trim() : "";
          if (!isObject(f) || name === "") {
            warn("a finish without a name, skipped");
            continue;
          }
          if (seen.has(name.toLowerCase())) {
            warn(`finish "${name}" listed twice`);
            continue;
          }
          seen.add(name.toLowerCase());
          const hex = cleanHex(f.hex);
          if (f.hex != null && hex === null) warn(`finish "${name}": bad hex, skipped`);
          if (f.imageUrl != null && !isUrl(f.imageUrl)) warn(`finish "${name}": bad imageUrl, skipped`);
          finishes.push({
            name,
            ...(hex !== null ? { hex } : {}),
            ...(isUrl(f.imageUrl) ? { imageUrl: f.imageUrl } : {}),
          });
        }
        if (finishes.length > 0) out.finishes = finishes;
      } else if (raw.finishes != null) warn("finishes is not a list, skipped");

      if (isObject(raw.dims)) {
        const dims: NonNullable<PhotoOverlay["dims"]> = {};
        for (const k of DIM_KEYS) {
          const n = raw.dims[k];
          if (n == null) continue;
          if (typeof n === "number" && Number.isFinite(n) && n > 0) dims[k] = n;
          else warn(`bad ${k}, skipped`);
        }
        out.dims = dims;
      }

      if (overlays.has(slug)) warn("already in another file; merged");
      overlays.set(slug, { ...overlays.get(slug), ...out });
    }
  }
  return { overlays, warnings };
}

/** One raw catalog row with its overlay merged in. */
export function applyOverlay(row: Json, overlay: PhotoOverlay): Json {
  const out: Json = { ...row };
  // Without a photo of its own, the main photo is the default finish's, so lists, the product page
  // and builds all show the same one.
  const main = overlay.imageUrl ?? overlay.finishes?.[0]?.imageUrl;
  if (main) out.imageUrl = main;
  if (overlay.finishes) {
    out.finishes = overlay.finishes;
    out.imageUrl ??= overlay.finishes.find((f) => f.imageUrl)?.imageUrl ?? null;
  }
  if (isCategory(row.category) && isObject(row.specs)) {
    const shape = SPEC_SCHEMAS[row.category].shape as Json;
    const specs: Json = { ...row.specs };
    for (const [k, n] of Object.entries(overlay.dims ?? {})) {
      if (k in shape) specs[k] ??= n;
    }
    if (overlay.finishes && "finishes" in shape) specs.finishes ??= overlay.finishes.map((f) => f.name);
    out.specs = specs;
  }
  return out;
}
