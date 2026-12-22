/**
 * Precompute the homepage's starter builds.
 *
 *   bun scripts/build-landing.ts
 *
 * Runs the recommender (lib/guided) once per budget stop and screen type, over products that have a
 * price, a photo and measurements, and writes:
 *   data/landing.json          the plans, by slug (live prices are joined on the server)
 *   public/landing/tile-*.webp one photo per category
 * Run it after catalog or recommender changes that should show up on the homepage, then
 * scripts/scene/render-all.sh to render any plan that changed.
 */
import { mkdir } from "node:fs/promises";
import sharp from "sharp";
import { loadGuidedCatalog } from "../lib/guided/catalog-fixture";
import { defaultAnswers, ROOM_PRESETS } from "../lib/guided/presets";
import { evaluateBuild } from "../lib/compat";
import { recommend } from "../lib/guided/recommend";
import { loadCatalog } from "./catalog-files";
import { convexRun } from "./convex-run";

const ROOT = new URL("..", import.meta.url).pathname;
const OUT = `${ROOT}public/landing`;
const BUDGETS = [1500, 2500, 4000, 6000, 10000, 15000, 25000];

/** Products kept off the homepage (scripts/scene has no good model for them). */
const skip = new Set((await Bun.file(`${ROOT}data/landing-skip.json`).json()) as string[]);
const has = (v: unknown) => typeof v === "number";

const rows = new Map((await loadCatalog()).products.map((p) => [p.slug, p]));

const usable = (await loadGuidedCatalog()).filter((p) => {
  const row = rows.get(p.slug!)!;
  if (!row.imageUrl || skip.has(row.slug) || row.prices.length === 0 || (row.releaseYear ?? 2024) < 2021) return false;
  const s = p.specs as Record<string, unknown>;
  if (p.category === "tv" || p.category === "receiver") return has(s.widthIn) && has(s.heightIn);
  if (p.category === "soundbar") return has(s.widthIn);
  if (p.category === "subwoofer") return has(s.heightIn);
  if (p.category === "screen") return has(s.widthIn) && has(s.heightIn) && s.aspect === "16:9" && (s.diagonalIn as number) <= 122;
  if (p.category === "speaker" && ["tower", "bookshelf"].includes(String(s.role))) return has(s.heightIn);
  if (p.category === "speaker" && s.role === "center") return has(s.widthIn);
  return true;
});

const plans: { budget: number; display: string; layout: string; lines: { slot: string; slug: string; qty: number }[] }[] = [];
for (const display of ["tv", "projector"] as const) {
  for (const budget of BUDGETS) {
    const r = recommend(usable, { ...defaultAnswers(ROOM_PRESETS.medium.room), budget, display });
    const o = r.options.find((x) => x.key === "balanced");
    if (!o || o.total > budget * 1.03) continue;
    plans.push({ budget, display, layout: o.layout, lines: o.lines.map((l) => ({ slot: l.slot, slug: l.product.slug!, qty: l.qty })) });
    console.log(`${display} $${budget}: ${o.layout} $${Math.round(o.total)}  ${o.lines.map((l) => l.product.slug).join(", ")}`);
  }
}

const stored = new Map((await convexRun<{ slug: string; url: string }[]>("images:listStored", {}, false)).map((x) => [x.slug, x.url]));
await mkdir(OUT, { recursive: true });
/** One photo per category for the browse tiles. */
const TILES: Record<string, string> = {
  tv: "lg-c5-oled-77",
  projector: "epson-pro-cinema-ls12000",
  screen: "silver-ticket-str-169120",
  receiver: "denon-avr-x3800h",
  amplifier: "emotiva-basx-a5-plus",
  speaker: "klipsch-reference-premiere-rp-8000f-ii",
  subwoofer: "svs-sb-3000-revolution",
  soundbar: "sonos-arc-ultra",
  source: "sony-playstation-5-pro",
};
const tiles: Record<string, { w: number; h: number }> = {};
for (const [category, slug] of Object.entries(TILES)) {
  const url = stored.get(slug) ?? rows.get(slug)?.imageUrl;
  if (!url) {
    console.warn(`no tile photo: ${slug}`);
    continue;
  }
  const trimmed = await sharp(Buffer.from(await (await fetch(url)).arrayBuffer())).ensureAlpha().trim({ threshold: 14 }).png().toBuffer();
  const info = await sharp(trimmed).resize(420, 420, { fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toFile(`${OUT}/tile-${category}.webp`);
  tiles[category] = { w: info.width, h: info.height };
}

/** Real findings from the compatibility engine, for builds people actually get wrong. */
const all = new Map((await loadGuidedCatalog()).map((p) => [p.slug!, p]));
const room = { widthFt: 13, lengthFt: 18, heightFt: 8, seatDistanceFt: 10, rows: 1, seatsPerRow: 3 };
const catches = (
  [
    ["receiver-processing", "5.1.4", [["receiver", "denon-avr-x1800h", 1], ["front", "svs-ultra-evolution-tower", 2], ["height", "svs-prime-elevation", 4]]],
    ["display-wall-width", "5.1", [["display", "epson-pro-cinema-ls12000", 1], ["screen", "silver-ticket-str-169150", 1], ["front", "focal-theva-n2", 2]]],
    ["dolby-vision", "5.1", [["display", "epson-pro-cinema-ls12000", 1], ["screen", "silver-ticket-str-169120", 1], ["source", "microsoft-xbox-series-x", 1]]],
  ] as [string, string, [string, string, number][]][]
).flatMap(([id, layout, lines]) => {
  const issue = evaluateBuild({ layout, room, lines: lines.map(([slot, slug, qty]) => ({ slot, qty, product: all.get(slug)! })) } as Parameters<typeof evaluateBuild>[0]).find((i) => i.id === id);
  if (!issue) console.warn(`no such finding: ${id}`);
  return issue ? [{ id, severity: issue.severity, title: issue.title, detail: issue.detail }] : [];
});
await Bun.write(`${ROOT}data/landing.json`, `${JSON.stringify({ plans, tiles, catches }, null, 1)}\n`);
console.log(`${plans.length} plans`);
