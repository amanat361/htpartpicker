/**
 * Seed the Convex catalog from data/catalog/*.json.
 *
 *   bun scripts/seed.ts                 # validate, then upsert into the dev deployment
 *   bun scripts/seed.ts --dry-run       # validate and report only
 *   bun scripts/seed.ts --prod          # target the production deployment
 *   bun scripts/seed.ts --wipe          # delete every product first
 *   bun scripts/seed.ts --verbose       # print warnings and auto-fixes per row
 *   bun scripts/seed.ts data/catalog/tv.json   # only some files
 *
 * Steps: read files, normalize obvious slips (units as strings, enum casing),
 * validate with the zod schemas in lib/catalog, dedupe slugs (first wins),
 * then call the internal `seed:importBatch` mutation in batches through
 * `bunx convex run` (uses the CLI's own deployment credentials, so no admin
 * key is needed; `--prod` is passed through). Invalid rows are reported and
 * skipped; the seed still runs for the valid ones.
 */
import { formatReport } from "../lib/catalog/validate";
import type { CatalogProduct } from "../lib/catalog/types";
import { loadCatalog } from "./catalog-files";

const BATCH_SIZE = 25;

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith("-")));
const paths = args.filter((a) => !a.startsWith("-"));
const prod = flags.has("--prod");
const dryRun = flags.has("--dry-run");
const wipe = flags.has("--wipe");
const verbose = flags.has("--verbose") || flags.has("-v");

const ROOT = new URL("..", import.meta.url).pathname;

async function convexRun<T>(fn: string, fnArgs: unknown): Promise<T> {
  const cmd = ["bunx", "convex", "run", fn, JSON.stringify(fnArgs)];
  if (prod) cmd.push("--prod");
  const proc = Bun.spawn(cmd, { cwd: ROOT, stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  if (code !== 0) {
    throw new Error(`convex run ${fn} failed (${code}):\n${err || out}`);
  }
  const text = out.trim();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`convex run ${fn}: unexpected output:\n${text}\n${err}`);
  }
}

const prepared = await loadCatalog(paths);
console.log(formatReport(prepared, { verbose }));

if (dryRun) {
  console.log("\nDry run: nothing written.");
  process.exit(0);
}

console.log(`\nTarget: ${prod ? "PRODUCTION" : "dev"} deployment`);

if (wipe) {
  let removed = 0;
  for (;;) {
    const n = await convexRun<number>("seed:wipeProducts", { limit: 500 });
    removed += n;
    if (n === 0) break;
  }
  console.log(`Wiped ${removed} products.`);
}

const products: CatalogProduct[] = prepared.products;
let inserted = 0;
let updated = 0;
let unchanged = 0;
const rejected: { slug: string; error: string }[] = [];

for (let i = 0; i < products.length; i += BATCH_SIZE) {
  const batch = products.slice(i, i + BATCH_SIZE);
  const res = await convexRun<{
    inserted: number;
    updated: number;
    unchanged: number;
    invalid: { slug: string; error: string }[];
  }>("seed:importBatch", { products: batch });
  inserted += res.inserted;
  updated += res.updated;
  unchanged += res.unchanged;
  rejected.push(...res.invalid);
  process.stdout.write(`  batch ${i / BATCH_SIZE + 1}: +${res.inserted} ~${res.updated} =${res.unchanged}\n`);
}

console.log(
  `\nSeeded ${products.length} products: ${inserted} inserted, ${updated} updated, ${unchanged} unchanged.`,
);
if (rejected.length > 0) {
  console.log(`Rejected by the server (${rejected.length}):`);
  for (const r of rejected) console.log(`  ${r.slug}: ${r.error}`);
}
const counts = await convexRun<Record<string, number>>("seed:counts", {});
console.log("Products per category:", counts);
