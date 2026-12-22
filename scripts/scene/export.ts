/**
 * Turn the PNGs from scripts/scene/render.py into web images and one file of part positions.
 *
 *   bun scripts/scene/export.ts
 *
 * Writes public/landing/scene/<plan>-<look>[-sm].webp and data/landing-scene.json.
 */
import { mkdir } from "node:fs/promises";
import sharp from "sharp";
import landing from "../../data/landing.json";

const ROOT = new URL("../..", import.meta.url).pathname;
const FROM = `${ROOT}data/scene-renders`;
const OUT = `${ROOT}public/landing/scene`;
await mkdir(OUT, { recursive: true });

const spots: Record<string, unknown> = {};
let bytes = 0;
for (const plan of landing.plans) {
  const key = `${plan.display}-${plan.budget}`;
  const file = Bun.file(`${FROM}/${key}.json`);
  if (!(await file.exists()) || !(await Bun.file(`${FROM}/${key}-night.png`).exists())) {
    console.warn(`not rendered yet: ${key}`);
    continue;
  }
  for (const look of ["day", "night"]) {
    const png = sharp(`${FROM}/${key}-${look}.png`).removeAlpha();
    const big = await png.clone().webp({ quality: 80, smartSubsample: true, effort: 6 }).toFile(`${OUT}/${key}-${look}.webp`);
    await png.clone().resize(1280).webp({ quality: 72, smartSubsample: true, effort: 6 }).toFile(`${OUT}/${key}-${look}-sm.webp`);
    bytes += big.size;
  }
  spots[key] = await file.json();
}
await Bun.write(`${ROOT}data/landing-scene.json`, `${JSON.stringify(spots)}\n`);
console.log(`${Object.keys(spots).length} scenes, ${Math.round(bytes / 1024 / Object.keys(spots).length / 2)} KB each`);
