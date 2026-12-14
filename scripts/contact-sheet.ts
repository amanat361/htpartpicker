/**
 * Contact sheets of every self-hosted product image, for eyeballing the
 * ingest (scripts/ingest-images.ts): 30 per sheet (5 columns x 6 rows),
 * 160px tiles on mid-grey so white boxes and transparent padding both show,
 * slug under each.
 *
 *   bun scripts/contact-sheet.ts           # dev deployment
 *   bun scripts/contact-sheet.ts --prod
 *
 * Writes .qa/contact-sheets/sheet-N.png (old sheets are removed first).
 */
import { mkdir, readdir, rm } from "node:fs/promises";
import sharp, { type OverlayOptions } from "sharp";
import { convexRun, pool } from "./convex-run";

const COLS = 5;
const ROWS = 6;
const TILE = 160;
const GAP = 16;
const LABEL = 44;
const MARGIN = 24;
const BG = { r: 128, g: 128, b: 128, alpha: 1 };
const MAX_LABEL = 23;

const prod = process.argv.includes("--prod");
const ROOT = new URL("..", import.meta.url).pathname;
const OUT = `${ROOT}.qa/contact-sheets`;

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function label(slug: string): Buffer {
  const lines = slug.match(new RegExp(`.{1,${MAX_LABEL}}`, "g")) ?? [slug];
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${LABEL}">` +
      lines.map((line, i) =>
        `<text x="${TILE / 2}" y="${12 + i * 11}" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="10" fill="#fff">${esc(line)}</text>`,
      ).join("") +
      `</svg>`,
  );
}

/** Thin outline of the tile box, so the 800x800 canvas edge is visible. */
const FRAME = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${TILE}">` +
    `<rect x="0.5" y="0.5" width="${TILE - 1}" height="${TILE - 1}" fill="none" stroke="#9a9a9a" stroke-width="1"/></svg>`,
);

async function tile(url: string): Promise<Buffer> {
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  return await sharp(buf)
    .resize(TILE, TILE, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
}

const items = await convexRun<{ slug: string; url: string }[]>("images:listStored", {}, prod);
console.log(`${items.length} stored images on ${prod ? "prod" : "dev"}.`);

const tiles: (Buffer | null)[] = Array.from({ length: items.length }, () => null);
await pool(items, 8, async (item, i) => {
  try {
    tiles[i] = await tile(item.url);
  } catch (e) {
    console.warn(`  ${item.slug}: ${(e as Error).message}`);
  }
});

await mkdir(OUT, { recursive: true });
for (const f of await readdir(OUT)) if (/^sheet-\d+\.png$/.test(f)) await rm(`${OUT}/${f}`);

const perSheet = COLS * ROWS;
const width = MARGIN * 2 + COLS * TILE + (COLS - 1) * GAP;
const height = MARGIN * 2 + ROWS * (TILE + LABEL) + (ROWS - 1) * GAP;
const written: string[] = [];
for (let s = 0; s * perSheet < items.length; s++) {
  const layers: OverlayOptions[] = [];
  items.slice(s * perSheet, (s + 1) * perSheet).forEach((item, k) => {
    const left = MARGIN + (k % COLS) * (TILE + GAP);
    const top = MARGIN + Math.floor(k / COLS) * (TILE + LABEL + GAP);
    layers.push({ input: FRAME, left, top });
    const t = tiles[s * perSheet + k];
    if (t) layers.push({ input: t, left, top });
    layers.push({ input: label(t ? item.slug : `MISSING ${item.slug}`), left, top: top + TILE });
  });
  const path = `${OUT}/sheet-${s + 1}.png`;
  await sharp({ create: { width, height, channels: 4, background: BG } })
    .composite(layers)
    .png()
    .toFile(path);
  written.push(path);
}
console.log(written.join("\n"));
if (tiles.some((t) => t === null)) process.exitCode = 1;
