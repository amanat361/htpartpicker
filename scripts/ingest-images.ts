/**
 * Self-host product images: download each product's source imageUrl and the
 * photo of each of its finishes, normalize them and store them in Convex file
 * storage (products.imageStorageId, finishImages), which the site then serves instead of hotlinking the retailer CDN
 * (convex/lib/productImage.ts).
 *
 *   bun scripts/ingest-images.ts                 # photos with no stored copy, or whose source URL changed (dev)
 *   bun scripts/ingest-images.ts --force         # redo every product
 *   bun scripts/ingest-images.ts --slug lg-c6-oled-55 --slug sonos-arc   # only these
 *   bun scripts/ingest-images.ts --prod          # target the production deployment
 *
 * Normalizing: auto-rotate (EXIF), trim near-uniform borders, fit inside an
 * 800x800 transparent canvas with ~6% padding, WebP q82. Uploads through
 * convex/images.ts. Failures (with reasons) go to .qa/image-failures.json;
 * those products keep showing their source imageUrl.
 */
import { mkdir } from "node:fs/promises";
import sharp from "sharp";
import { convexRun, pool } from "./convex-run";

const CANVAS = 800;
const PAD = Math.round(CANVAS * 0.06);
const INNER = CANVAS - 2 * PAD;
const QUALITY = 82;
const TIMEOUT_MS = 20_000;
const CONCURRENCY = 6;
const MAX_BYTES = 25 * 1024 * 1024;
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const ROOT = new URL("..", import.meta.url).pathname;

// --- args ------------------------------------------------------------------

const argv = process.argv.slice(2);
let force = false;
let prod = false;
const slugs = new Set<string>();
for (let i = 0; i < argv.length; i++) {
  const a = argv[i]!;
  if (a === "--force") force = true;
  else if (a === "--prod") prod = true;
  else if (a === "--slug") {
    const s = argv[++i];
    if (s === undefined) throw new Error("--slug needs a value");
    slugs.add(s);
  } else if (a.startsWith("--slug=")) slugs.add(a.slice("--slug=".length));
  else throw new Error(`Unknown argument: ${a}`);
}

const run = <T>(fn: string, args: unknown) => convexRun<T>(fn, args, prod);

// --- download + normalize ---------------------------------------------------

async function download(url: string): Promise<Buffer> {
  const origin = new URL(url).origin;
  const res = await fetch(url, {
    headers: {
      "User-Agent": UA,
      Referer: `${origin}/`,
      Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const type = res.headers.get("content-type") ?? "";
  if (type.startsWith("text/") || type.includes("html") || type.includes("json")) {
    throw new Error(`not an image (content-type ${type})`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length === 0) throw new Error("empty body");
  if (buf.length > MAX_BYTES) throw new Error(`too large (${buf.length} bytes)`);
  return buf;
}

export async function normalize(input: Buffer): Promise<{ webp: Buffer; srcW: number; srcH: number }> {
  // Rotate first so trim and resize see the upright image.
  const upright = await sharp(input, { failOn: "none", animated: false }).rotate().ensureAlpha().png().toBuffer();
  const meta = await sharp(upright).metadata();
  let trimmed = upright;
  try {
    trimmed = await sharp(upright).trim({ threshold: 12 }).png().toBuffer();
  } catch {
    // A fully uniform image can't be trimmed; keep it as is.
  }
  const fitted = await sharp(trimmed)
    .resize(INNER, INNER, { fit: "inside", kernel: "lanczos3" })
    .png()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = fitted.info;
  const left = Math.floor((CANVAS - width) / 2);
  const top = Math.floor((CANVAS - height) / 2);
  const webp = await sharp(fitted.data)
    .extend({
      top,
      bottom: CANVAS - height - top,
      left,
      right: CANVAS - width - left,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .webp({ quality: QUALITY, alphaQuality: 90, effort: 5 })
    .toBuffer();
  return { webp, srcW: meta.width ?? 0, srcH: meta.height ?? 0 };
}

// --- upload URLs, fetched in batches ----------------------------------------

const urlStock: string[] = [];
let urlRefill: Promise<void> | null = null;
let urlsWanted = 0;

async function takeUploadUrl(): Promise<string> {
  while (urlStock.length === 0) {
    urlRefill ??= run<string[]>("images:generateUploadUrls", { count: Math.max(1, Math.min(50, urlsWanted)) })
      .then((urls) => {
        urlStock.push(...urls);
      })
      .finally(() => {
        urlRefill = null;
      });
    await urlRefill;
  }
  urlsWanted--;
  return urlStock.pop()!;
}

async function upload(webp: Buffer): Promise<string> {
  const url = await takeUploadUrl();
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "image/webp" },
    body: new Blob([new Uint8Array(webp)], { type: "image/webp" }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) throw new Error(`upload HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const { storageId } = (await res.json()) as { storageId: string };
  return storageId;
}

// --- main ------------------------------------------------------------------

type Source = {
  slug: string;
  imageUrl: string | null;
  /** The stored copy was made from the current URL. */
  hasStored: boolean;
  finishes: { imageUrl: string; hasStored: boolean }[];
};
type Photo = { slug: string; imageUrl: string; finish: boolean; hasStored: boolean };
type Failure = { slug: string; imageUrl: string | null; reason: string };

if (import.meta.main) {
  console.log(`Target: ${prod ? "PRODUCTION" : "dev"} deployment`);
  const all = await run<Source[]>("images:listSources", {});
  const unknown = [...slugs].filter((s) => !all.some((p) => p.slug === s));
  for (const s of unknown) console.warn(`  unknown slug: ${s}`);

  const scoped = slugs.size > 0 ? all.filter((p) => slugs.has(p.slug)) : all;
  const noSource = scoped.filter((p) => p.imageUrl === null);
  const photos = scoped.flatMap((p): Photo[] => [
    ...(p.imageUrl === null ? [] : [{ slug: p.slug, imageUrl: p.imageUrl, finish: false, hasStored: p.hasStored }]),
    ...p.finishes.map((f) => ({ slug: p.slug, imageUrl: f.imageUrl, finish: true, hasStored: f.hasStored })),
  ]);
  const todo = photos.filter((p) => force || !p.hasStored);
  console.log(
    `${scoped.length} products in scope, ${photos.length} photos (${photos.filter((p) => p.finish).length} of finishes): ${todo.length} to ingest, ${photos.length - todo.length} already stored. ${noSource.length} products without imageUrl.`,
  );
  urlsWanted = todo.length;

  let ok = 0;
  const failures: Failure[] = [];
  const small: string[] = [];
  let done = 0;

  await pool(todo, CONCURRENCY, async (p) => {
    const src = p.imageUrl;
    try {
      let bytes: Buffer;
      try {
        bytes = await download(src);
      } catch (e) {
        const err = e as Error;
        throw new Error(`download: ${err.name === "TimeoutError" ? "timed out after 20s" : err.message}`);
      }
      let out: Awaited<ReturnType<typeof normalize>>;
      try {
        out = await normalize(bytes);
      } catch (e) {
        throw new Error(`decode: ${(e as Error).message}`);
      }
      if (Math.max(out.srcW, out.srcH) < 300) small.push(`${p.slug} (${out.srcW}x${out.srcH})`);
      const storageId = await upload(out.webp);
      const res = await run<string>(p.finish ? "images:setFinishImage" : "images:setProductImage", {
        slug: p.slug,
        source: src,
        storageId,
      });
      if (res !== "ok") throw new Error(`store: ${res}`);
      ok++;
      console.log(`  OK ${p.slug}${p.finish ? " (finish)" : ""}`);
    } catch (e) {
      failures.push({ slug: p.slug, imageUrl: src, reason: (e as Error).message.split("\n")[0]! });
    }
    done++;
    if (done % 25 === 0 || done === todo.length) {
      console.log(`  ${done}/${todo.length} (ok ${ok}, failed ${failures.length})`);
    }
  });

  failures.sort((a, b) => a.slug.localeCompare(b.slug));
  await mkdir(`${ROOT}.qa`, { recursive: true });
  await Bun.write(
    `${ROOT}.qa/image-failures.json`,
    JSON.stringify(
      {
        at: new Date().toISOString(),
        target: prod ? "prod" : "dev",
        failures,
        noImageUrl: noSource.map((p) => p.slug),
        smallSources: small.sort(),
      },
      null,
      2,
    ) + "\n",
  );

  console.log(`\nIngested ${ok}, failed ${failures.length}.`);
  for (const f of failures) console.log(`  FAIL ${f.slug}: ${f.reason}`);
  if (small.length > 0) console.log(`Small sources (<300px, upscaled): ${small.join(", ")}`);
  if (noSource.length > 0) console.log(`No imageUrl: ${noSource.map((p) => p.slug).join(", ")}`);
  console.log(`Details: ${ROOT}.qa/image-failures.json`);
  process.exit(failures.length > 0 ? 1 : 0);
}
