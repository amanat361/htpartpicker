/**
 * Precompute the homepage's starter builds.
 *
 *   bun scripts/build-landing.ts [--sheet out.png]
 *
 * Runs the recommender (lib/guided) once per budget stop and screen type, over products that have a
 * price, a photo and measurements, and writes:
 *   data/landing.json          the plans, by slug (live prices are joined on the server)
 *   public/landing/<slug>.webp tightly trimmed photos for the to-scale room
 * Run it after catalog or recommender changes that should show up on the homepage.
 */
import { mkdir } from "node:fs/promises";
import sharp from "sharp";
import { loadGuidedCatalog } from "../lib/guided/catalog-fixture";
import { defaultAnswers, ROOM_PRESETS } from "../lib/guided/presets";
import { evaluateBuild } from "../lib/compat";
import { recommend } from "../lib/guided/recommend";
import type { GuidedProduct } from "../lib/guided/types";
import { loadCatalog } from "./catalog-files";
import { convexRun } from "./convex-run";

const ROOT = new URL("..", import.meta.url).pathname;
const OUT = `${ROOT}public/landing`;
const BUDGETS = [1500, 2500, 4000, 6000, 10000, 15000, 25000];
/** Slots drawn in the room; the rest only appear in the parts list. */
const STAGED = new Set(["display", "receiver", "soundbar", "front", "center", "subwoofer"]);

/** Photos that don't stage well (odd angle, lifestyle shot, several products in one frame). */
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
const staged = new Map<string, GuidedProduct>();
for (const display of ["tv", "projector"] as const) {
  for (const budget of BUDGETS) {
    const r = recommend(usable, { ...defaultAnswers(ROOM_PRESETS.medium.room), budget, display });
    const o = r.options.find((x) => x.key === "balanced");
    if (!o || o.total > budget * 1.03) continue;
    plans.push({ budget, display, layout: o.layout, lines: o.lines.map((l) => ({ slot: l.slot, slug: l.product.slug!, qty: l.qty })) });
    for (const l of o.lines) if (STAGED.has(l.slot) && l.product.category !== "projector") staged.set(l.product.slug!, l.product);
    console.log(`${display} $${budget}: ${o.layout} $${Math.round(o.total)}  ${o.lines.map((l) => l.product.slug).join(", ")}`);
  }
}

const stored = new Map((await convexRun<{ slug: string; url: string }[]>("images:listStored", {}, false)).map((x) => [x.slug, x.url]));
await mkdir(OUT, { recursive: true });
/** Pixel size of the trimmed photo and the product's real size in inches. */
const photos: Record<string, { w: number; h: number; wIn: number | null; hIn: number | null }> = {};
for (const [slug, p] of staged) {
  const res = await fetch(stored.get(slug) ?? rows.get(slug)!.imageUrl!);
  if (!res.ok) {
    console.warn(`no photo for ${slug}: HTTP ${res.status}`);
    continue;
  }
  const trimmed = await sharp(Buffer.from(await res.arrayBuffer())).ensureAlpha().trim({ threshold: 14 }).png().toBuffer();
  const max = p.category === "tv" ? 900 : 560;
  const info = await sharp(trimmed)
    .resize(max, max, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80, alphaQuality: 90 })
    .toFile(`${OUT}/${slug}.webp`);
  const spec = p.specs as { widthIn?: number | null; heightIn?: number | null };
  photos[slug] = { w: info.width, h: info.height, wIn: spec.widthIn ?? null, hIn: spec.heightIn ?? null };
}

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
await Bun.write(`${ROOT}data/landing.json`, `${JSON.stringify({ plans, photos, tiles, catches }, null, 1)}\n`);
console.log(`${plans.length} plans, ${Object.keys(photos).length} photos`);

/** Contact sheet for picking what goes in data/landing-skip.json. */
const at = process.argv.indexOf("--sheet");
if (at > 0) {
  const names = Object.keys(photos);
  const cols = 7;
  const height = Math.ceil(names.length / cols) * 200;
  const cells = await Promise.all(
    names.map(async (s, i) => ({
      input: await sharp(`${OUT}/${s}.webp`)
        .resize(200, 170, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .flatten({ background: "#ffd9d9" })
        .png()
        .toBuffer(),
      left: (i % cols) * 210,
      top: Math.floor(i / cols) * 200,
    })),
  );
  const labels = names.map((s, i) => `<text x="${(i % cols) * 210 + 4}" y="${Math.floor(i / cols) * 200 + 188}" font-size="12">${s.slice(0, 32)}</text>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * 210}" height="${height}">${labels.join("")}</svg>`;
  await sharp({ create: { width: cols * 210, height, channels: 3, background: "#fff" } })
    .composite([...cells, { input: Buffer.from(svg), left: 0, top: 0 }])
    .png()
    .toFile(process.argv[at + 1]!);
}
