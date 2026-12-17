/**
 * Merge researched retailer offers and product images from data/enrichment/*.json
 * into data/catalog/*.json, keyed by product slug.
 *
 *   bun scripts/enrich-offers.ts                  # dry run: report what would change
 *   bun scripts/enrich-offers.ts --apply          # write the changes
 *   bun scripts/enrich-offers.ts --slug lg-c5-oled-65 --slug sonos-arc   # only these
 *   bun scripts/enrich-offers.ts --json           # machine-readable plan
 *   bun scripts/enrich-offers.ts --max-age-days 30   # ignore offers checked longer ago (default 21)
 *   bun scripts/enrich-offers.ts --self-test      # run the merge against a temp copy and check it
 *
 * Options for testing: --catalog-dir <dir>, --enrichment-dir <dir>.
 *
 * Rules
 * - Offers are matched to existing prices by retailer (case, spacing and
 *   punctuation ignored, so "Worldwide Stereo" = "World Wide Stereo"). A newer
 *   check replaces the retailer's price and URL; an older one is ignored. A new
 *   retailer is appended. Existing prices from retailers we didn't check stay.
 * - priceCheckedAt becomes the oldest date among the resulting prices (existing
 *   prices count as of the row's current priceCheckedAt), so the date never
 *   claims a price is fresher than it is.
 * - Offers that are unavailable, older than --max-age-days, priced at zero or
 *   pointing at a search/listing page are rejected and reported.
 * - imageUrl and productUrl are only filled when the row has none, unless the
 *   enrichment entry says `"replace": true` for that field.
 * - Only the changed fields are spliced into the file text, so formatting of
 *   untouched rows and fields is kept byte for byte. Each file is re-read right
 *   before writing and skipped if someone changed it since it was planned.
 * - Running it again after --apply changes nothing (idempotent).
 * - Rows the merge would leave invalid are not written.
 */
import { mkdtemp, readdir, rename, rm, cp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { isCategory } from "../lib/catalog/types";
import { prepareCatalog } from "../lib/catalog/validate";

const ROOT = resolve(import.meta.dir, "..");

// --- enrichment data shape ------------------------------------------------

export type EnrichmentOffer = {
  retailer: string;
  price: number;
  url: string;
  /** ISO timestamp the price was seen, e.g. "2026-12-16T21:04:00Z". */
  checkedAt: string;
  /** "in_stock" | "preorder" | "backorder" | "out_of_stock" | "unknown". */
  availability?: string;
  /** Exact model/variant the price is for (retailer SKU, variant title). */
  variant?: string;
  /** Units the price buys: 1 or 2 (pair). Must match the row's soldAs. */
  quantity?: number;
  /** How the price was read, e.g. "shopify variant json", "json-ld offer". */
  evidence?: string;
};

export type EnrichmentField = {
  url: string;
  checkedAt: string;
  source?: string;
  /** Overwrite a non-null value already in the catalog. */
  replace?: boolean;
};

export type EnrichmentEntry = {
  slug: string;
  offers?: EnrichmentOffer[];
  image?: EnrichmentField;
  productUrl?: EnrichmentField;
  notes?: string;
};

export type EnrichmentFile = { entries: EnrichmentEntry[] };

// --- pure merge -------------------------------------------------------------

type Price = { retailer: string; price: number; url: string };
type Row = {
  slug: string;
  category: string;
  prices: Price[];
  priceCheckedAt: string;
  imageUrl: string | null;
  productUrl: string | null;
  specs?: { soldAs?: string | null };
};

export type Change = {
  slug: string;
  file: string;
  added: Price[];
  updated: { retailer: string; from: number; to: number; url: string }[];
  priceCheckedAt?: { from: string; to: string };
  imageUrl?: { from: string | null; to: string };
  productUrl?: { from: string | null; to: string };
  next: Pick<Row, "prices" | "priceCheckedAt" | "imageUrl" | "productUrl">;
};

export type Rejection = { slug: string; reason: string; offer?: EnrichmentOffer };

export function retailerKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "")
    .replace(/^the/, "")
    .replace(/(com|inc|llc)$/, "");
}

const SEARCH_URL_RE =
  /([?&](q|query|keyword|keywords|searchterm|st|k|searchinfo|search|d)=)|\/search\b|\/s\?|\/sr\?|\/l\/\?|\/c\/|\/collections\/[^/]+\/?$|\/category\//i;

export function isSearchUrl(url: string): boolean {
  return SEARCH_URL_RE.test(url);
}

const day = (iso: string) => iso.slice(0, 10);

export function checkOffer(
  offer: EnrichmentOffer,
  row: Row,
  now: Date,
  maxAgeDays: number,
): string | null {
  if (!offer.retailer?.trim()) return "missing retailer";
  if (!(typeof offer.price === "number" && Number.isFinite(offer.price) && offer.price > 0))
    return "price must be a positive number";
  let u: URL;
  try {
    u = new URL(offer.url);
  } catch {
    return "invalid url";
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return "url must be http(s)";
  if (isSearchUrl(offer.url)) return "url looks like a search or listing page";
  const t = Date.parse(offer.checkedAt);
  if (!Number.isFinite(t)) return "missing or invalid checkedAt";
  if (t > now.getTime() + 36e5) return "checkedAt is in the future";
  if ((now.getTime() - t) / 864e5 > maxAgeDays) return `older than ${maxAgeDays} days`;
  const avail = offer.availability ?? "unknown";
  if (avail === "out_of_stock" || avail === "discontinued") return `not purchasable (${avail})`;
  const soldAs = row.specs?.soldAs;
  if (offer.quantity !== undefined && soldAs) {
    const want = soldAs === "pair" ? 2 : 1;
    if (offer.quantity !== want) return `quantity ${offer.quantity} does not match soldAs ${soldAs}`;
  }
  return null;
}

/** Merge one entry into one row. Returns null when nothing would change. */
export function mergeEntry(
  row: Row,
  file: string,
  entry: EnrichmentEntry,
  opts: { now: Date; maxAgeDays: number },
  rejections: Rejection[],
): Change | null {
  // Each price carries the date it was seen.
  const dated = row.prices.map((p) => ({ ...p, date: row.priceCheckedAt }));
  const added: Price[] = [];
  const updated: Change["updated"] = [];

  // Newest offer per retailer wins within the enrichment data itself.
  const best = new Map<string, EnrichmentOffer>();
  for (const offer of entry.offers ?? []) {
    const why = checkOffer(offer, row, opts.now, opts.maxAgeDays);
    if (why) {
      rejections.push({ slug: row.slug, reason: why, offer });
      continue;
    }
    const k = retailerKey(offer.retailer);
    const prev = best.get(k);
    if (!prev || Date.parse(offer.checkedAt) > Date.parse(prev.checkedAt)) best.set(k, offer);
  }

  for (const [k, offer] of best) {
    const price = Math.round(offer.price * 100) / 100;
    const date = day(offer.checkedAt);
    const i = dated.findIndex((p) => retailerKey(p.retailer) === k);
    if (i === -1) {
      dated.push({ retailer: offer.retailer, price, url: offer.url, date });
      added.push({ retailer: offer.retailer, price, url: offer.url });
      continue;
    }
    const cur = dated[i]!;
    if (date < cur.date) continue; // the catalog's own check is newer
    if (cur.price === price && cur.url === offer.url) {
      // Same price seen again: the price is now confirmed as of this date.
      if (date > cur.date) dated[i] = { ...cur, date };
      continue;
    }
    updated.push({ retailer: cur.retailer, from: cur.price, to: price, url: offer.url });
    dated[i] = { retailer: cur.retailer, price, url: offer.url, date };
  }

  const prices = dated.map(({ retailer, price, url }) => ({ retailer, price, url }));
  // A row's date only moves when every one of its prices has been seen on or after it.
  const priceCheckedAt =
    added.length + updated.length > 0 || dated.every((p) => p.date > row.priceCheckedAt)
      ? dated.reduce((min, p) => (p.date < min ? p.date : min), dated[0]?.date ?? row.priceCheckedAt)
      : row.priceCheckedAt;

  const change: Change = {
    slug: row.slug,
    file,
    added,
    updated,
    next: { prices, priceCheckedAt, imageUrl: row.imageUrl, productUrl: row.productUrl },
  };
  if (priceCheckedAt !== row.priceCheckedAt) change.priceCheckedAt = { from: row.priceCheckedAt, to: priceCheckedAt };

  for (const field of ["image", "productUrl"] as const) {
    const f = entry[field];
    if (!f) continue;
    const key = field === "image" ? "imageUrl" : "productUrl";
    let ok = true;
    try {
      ok = /^https?:$/.test(new URL(f.url).protocol);
    } catch {
      ok = false;
    }
    if (!ok) {
      rejections.push({ slug: row.slug, reason: `${key}: invalid url` });
      continue;
    }
    if (field === "productUrl" && isSearchUrl(f.url)) {
      rejections.push({ slug: row.slug, reason: `${key}: looks like a search page` });
      continue;
    }
    const cur = row[key];
    if (cur === f.url || (cur !== null && !f.replace)) continue;
    change.next[key] = f.url;
    change[key] = { from: cur, to: f.url };
  }

  const changed =
    added.length > 0 || updated.length > 0 || change.priceCheckedAt || change.imageUrl || change.productUrl;
  return changed ? change : null;
}

// --- surgical JSON text edits ------------------------------------------------

/** Skip whitespace from i. */
function ws(s: string, i: number): number {
  while (i < s.length && /\s/.test(s[i]!)) i++;
  return i;
}

/** End index (exclusive) of the JSON value starting at i. */
function valueEnd(s: string, i: number): number {
  const c = s[i];
  if (c === '"') {
    i++;
    while (s[i] !== '"') i += s[i] === "\\" ? 2 : 1;
    return i + 1;
  }
  if (c === "{" || c === "[") {
    let depth = 0;
    for (; i < s.length; i++) {
      const ch = s[i]!;
      if (ch === '"') {
        i = valueEnd(s, i) - 1;
        continue;
      }
      if (ch === "{" || ch === "[") depth++;
      else if (ch === "}" || ch === "]") {
        depth--;
        if (depth === 0) return i + 1;
      }
    }
    throw new Error("unterminated JSON value");
  }
  const m = /^(?:-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/.exec(s.slice(i, i + 40));
  if (!m) throw new Error(`bad JSON value at ${i}`);
  return i + m[0].length;
}

/** Spans of the top-level array's elements. */
export function elementSpans(s: string): { start: number; end: number }[] {
  let i = ws(s, 0);
  if (s[i] !== "[") throw new Error("top level is not an array");
  i = ws(s, i + 1);
  const out: { start: number; end: number }[] = [];
  while (s[i] !== "]") {
    const end = valueEnd(s, i);
    out.push({ start: i, end });
    i = ws(s, end);
    if (s[i] === ",") i = ws(s, i + 1);
  }
  return out;
}

/** Spans of an object's direct members: key -> value span. */
function memberSpans(s: string, start: number): Map<string, { start: number; end: number }> {
  const out = new Map<string, { start: number; end: number }>();
  let i = ws(s, start + 1);
  while (s[i] !== "}") {
    const kEnd = valueEnd(s, i);
    const key = JSON.parse(s.slice(i, kEnd)) as string;
    i = ws(s, kEnd);
    if (s[i] !== ":") throw new Error("expected ':'");
    i = ws(s, i + 1);
    const vEnd = valueEnd(s, i);
    out.set(key, { start: i, end: vEnd });
    i = ws(s, vEnd);
    if (s[i] === ",") i = ws(s, i + 1);
  }
  return out;
}

/** Serialize a value the way the catalog does, indented to sit at `indent`. */
function render(value: unknown, indent: string): string {
  return JSON.stringify(value, null, 2).replace(/\n/g, `\n${indent}`);
}

/** Apply field changes to the row with `slug` in file text `s`. */
export function spliceRow(s: string, slug: string, next: Partial<Row>): string {
  for (const span of elementSpans(s)) {
    const members = memberSpans(s, span.start);
    const slugSpan = members.get("slug");
    if (!slugSpan || JSON.parse(s.slice(slugSpan.start, slugSpan.end)) !== slug) continue;
    const edits = Object.entries(next)
      .map(([k, v]) => ({ k, v, span: members.get(k) }))
      .filter((e) => e.span && s.slice(e.span.start, e.span.end) !== JSON.stringify(e.v));
    for (const e of edits) if (!e.span) throw new Error(`${slug}: field ${e.k} missing`);
    // Right to left so earlier offsets stay valid.
    edits.sort((a, b) => b.span!.start - a.span!.start);
    let out = s;
    for (const { v, span: sp } of edits) {
      const lineStart = out.lastIndexOf("\n", sp!.start) + 1;
      const indent = /^\s*/.exec(out.slice(lineStart))![0];
      const current = JSON.parse(out.slice(sp!.start, sp!.end));
      if (JSON.stringify(current) === JSON.stringify(v)) continue;
      out = out.slice(0, sp!.start) + render(v, indent) + out.slice(sp!.end);
    }
    return out;
  }
  throw new Error(`slug ${slug} not found`);
}

// --- IO ---------------------------------------------------------------------

async function loadEnrichment(dir: string): Promise<EnrichmentEntry[]> {
  const files = (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  const entries: EnrichmentEntry[] = [];
  for (const f of files) {
    const data = JSON.parse(await Bun.file(join(dir, f)).text()) as EnrichmentFile;
    if (!Array.isArray(data.entries)) continue; // reports and other files
    entries.push(...data.entries);
  }
  return entries;
}

type CatalogFile = { file: string; path: string; text: string };

async function loadCatalogFiles(dir: string): Promise<CatalogFile[]> {
  const files = (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  return Promise.all(files.map(async (file) => ({ file, path: join(dir, file), text: await Bun.file(join(dir, file)).text() })));
}

function validate(files: { file: string; text: string }[]) {
  const prepared = prepareCatalog(
    files.map((f) => {
      const base = basename(f.file, ".json");
      return { file: f.file, content: f.text, expectedCategory: isCategory(base) ? base : undefined };
    }),
  );
  const bad = new Set<string>();
  for (const r of prepared.files) for (const row of r.rows) if (!row.ok && row.slug) bad.add(row.slug);
  return bad;
}

export type Plan = {
  changes: Change[];
  rejections: Rejection[];
  unknownSlugs: string[];
  /** Rows the merge would make invalid; their changes are dropped. */
  wouldBreak: string[];
  texts: Map<string, { before: string; after: string; path: string }>;
};

export async function plan(opts: {
  catalogDir: string;
  enrichmentDir: string;
  slugs?: Set<string>;
  now?: Date;
  maxAgeDays?: number;
}): Promise<Plan> {
  const now = opts.now ?? new Date();
  const maxAgeDays = opts.maxAgeDays ?? 21;
  const files = await loadCatalogFiles(opts.catalogDir);
  const rows = new Map<string, { row: Row; file: string }>();
  for (const f of files) {
    let data: unknown;
    try {
      data = JSON.parse(f.text);
    } catch {
      continue; // a half-written file from another editor: leave it alone
    }
    if (!Array.isArray(data)) continue;
    for (const r of data as Row[]) if (r && typeof r.slug === "string" && !rows.has(r.slug)) rows.set(r.slug, { row: r, file: f.file });
  }

  const entries = await loadEnrichment(opts.enrichmentDir);
  const bySlug = new Map<string, EnrichmentEntry>();
  const variantOwners = new Map<string, string>();
  for (const e of entries) {
    for (const { url } of e.offers ?? []) {
      const owner = variantOwners.get(url);
      if (owner && owner !== e.slug) {
        throw new Error(`Retailer URL shared by ${owner} and ${e.slug}: ${url}`);
      }
      variantOwners.set(url, e.slug);
    }
    const prev = bySlug.get(e.slug);
    bySlug.set(
      e.slug,
      prev
        ? { ...prev, ...e, offers: [...(prev.offers ?? []), ...(e.offers ?? [])], image: e.image ?? prev.image, productUrl: e.productUrl ?? prev.productUrl }
        : e,
    );
  }

  const rejections: Rejection[] = [];
  const unknownSlugs: string[] = [];
  const changes: Change[] = [];
  for (const [slug, entry] of bySlug) {
    if (opts.slugs && opts.slugs.size > 0 && !opts.slugs.has(slug)) continue;
    const hit = rows.get(slug);
    if (!hit) {
      unknownSlugs.push(slug);
      continue;
    }
    const c = mergeEntry(hit.row, hit.file, entry, { now, maxAgeDays }, rejections);
    if (c) changes.push(c);
  }

  const texts = new Map<string, { before: string; after: string; path: string }>();
  for (const f of files) texts.set(f.file, { before: f.text, after: f.text, path: f.path });
  for (const c of changes) {
    const t = texts.get(c.file)!;
    t.after = spliceRow(t.after, c.slug, c.next);
  }

  // Never introduce invalid rows.
  const badBefore = validate(files.map((f) => ({ file: f.file, text: f.text })));
  const badAfter = validate([...texts].map(([file, t]) => ({ file, text: t.after })));
  const wouldBreak = [...badAfter].filter((s) => !badBefore.has(s) && changes.some((c) => c.slug === s));
  if (wouldBreak.length > 0) {
    for (const t of texts.values()) t.after = t.before;
    const keep = changes.filter((c) => !wouldBreak.includes(c.slug));
    for (const c of keep) {
      const t = texts.get(c.file)!;
      t.after = spliceRow(t.after, c.slug, c.next);
    }
    return { changes: keep, rejections, unknownSlugs, wouldBreak, texts };
  }
  return { changes, rejections, unknownSlugs, wouldBreak, texts };
}

/** Write planned files atomically, skipping any that changed on disk since planning. */
export async function applyPlan(p: Plan): Promise<{ written: string[]; skipped: string[] }> {
  const written: string[] = [];
  const skipped: string[] = [];
  for (const [file, t] of p.texts) {
    if (t.after === t.before) continue;
    const onDisk = await Bun.file(t.path).text();
    if (onDisk !== t.before) {
      skipped.push(file);
      continue;
    }
    const tmp = `${t.path}.enrich-${process.pid}.tmp`;
    await Bun.write(tmp, t.after);
    await rename(tmp, t.path);
    written.push(file);
  }
  return { written, skipped };
}

function formatPlan(p: Plan): string {
  const lines: string[] = [];
  const money = (n: number) => `$${n.toFixed(2)}`;
  for (const c of p.changes) {
    lines.push(`${c.slug}  (${c.file})`);
    for (const a of c.added) lines.push(`  + ${a.retailer} ${money(a.price)}  ${a.url}`);
    for (const u of c.updated) lines.push(`  ~ ${u.retailer} ${money(u.from)} -> ${money(u.to)}  ${u.url}`);
    if (c.priceCheckedAt) lines.push(`  priceCheckedAt ${c.priceCheckedAt.from} -> ${c.priceCheckedAt.to}`);
    if (c.imageUrl) lines.push(`  imageUrl ${c.imageUrl.from ?? "null"} -> ${c.imageUrl.to}`);
    if (c.productUrl) lines.push(`  productUrl ${c.productUrl.from ?? "null"} -> ${c.productUrl.to}`);
  }
  if (p.rejections.length) {
    lines.push("", `Rejected (${p.rejections.length}):`);
    for (const r of p.rejections) lines.push(`  ${r.slug}: ${r.reason}${r.offer ? ` [${r.offer.retailer} ${r.offer.url}]` : ""}`);
  }
  if (p.unknownSlugs.length) lines.push("", `Slugs not in the catalog (${p.unknownSlugs.length}): ${p.unknownSlugs.join(", ")}`);
  if (p.wouldBreak.length) lines.push("", `Skipped, would make rows invalid: ${p.wouldBreak.join(", ")}`);
  const added = p.changes.reduce((n, c) => n + c.added.length, 0);
  const updated = p.changes.reduce((n, c) => n + c.updated.length, 0);
  const images = p.changes.filter((c) => c.imageUrl).length;
  const purls = p.changes.filter((c) => c.productUrl).length;
  const filesTouched = [...p.texts.values()].filter((t) => t.after !== t.before).length;
  lines.push(
    "",
    `${p.changes.length} rows change in ${filesTouched} files: ${added} offers added, ${updated} updated, ${images} images, ${purls} product URLs.`,
  );
  return lines.join("\n");
}

// --- self test ----------------------------------------------------------------

async function selfTest(): Promise<void> {
  const assert = (cond: unknown, msg: string) => {
    if (!cond) throw new Error(`self-test failed: ${msg}`);
  };
  // Unit checks.
  assert(retailerKey("Worldwide Stereo") === retailerKey("World Wide Stereo"), "retailer key spacing");
  assert(retailerKey("B&H") === retailerKey("B and H"), "retailer key ampersand");
  assert(isSearchUrl("https://www.abt.com/resources/pages/search.php?keywords=x"), "search url");
  assert(isSearchUrl("https://www.amazon.com/s?k=lg+c5"), "amazon search url");
  assert(!isSearchUrl("https://listenup.com/products/lg-c5?variant=1"), "variant url is not search");
  const row: Row = {
    slug: "x",
    category: "speaker",
    prices: [{ retailer: "Abt", price: 100, url: "https://a/1" }],
    priceCheckedAt: "2026-12-01",
    imageUrl: null,
    productUrl: "https://m/1",
    specs: { soldAs: "pair" },
  };
  const now = new Date("2026-12-16T12:00:00Z");
  const rej: Rejection[] = [];
  const c = mergeEntry(
    row,
    "f.json",
    {
      slug: "x",
      offers: [
        { retailer: "abt", price: 90, url: "https://a/2", checkedAt: "2026-12-16T10:00:00Z" },
        { retailer: "Shop", price: 80, url: "https://s/1", checkedAt: "2026-12-16T10:00:00Z", quantity: 1 },
        { retailer: "Old", price: 80, url: "https://o/1", checkedAt: "2026-10-01T10:00:00Z" },
        { retailer: "Gone", price: 80, url: "https://g/1", checkedAt: "2026-12-16T10:00:00Z", availability: "out_of_stock" },
        { retailer: "Srch", price: 80, url: "https://s/search?q=x", checkedAt: "2026-12-16T10:00:00Z" },
      ],
      image: { url: "https://img/1.jpg", checkedAt: "2026-12-16T10:00:00Z" },
      productUrl: { url: "https://m/2", checkedAt: "2026-12-16T10:00:00Z" },
    },
    { now, maxAgeDays: 21 },
    rej,
  );
  assert(c && c.updated.length === 1 && c.added.length === 0, "abt updated, nothing added");
  assert(rej.length === 4, `four rejections, got ${rej.length}`);
  assert(c!.next.priceCheckedAt === "2026-12-16", "all prices fresh -> date moves");
  assert(c!.next.imageUrl === "https://img/1.jpg", "image filled");
  assert(c!.next.productUrl === "https://m/1", "productUrl kept without replace");

  const c2 = mergeEntry(
    { ...row, prices: [...row.prices, { retailer: "Other", price: 120, url: "https://x/1" }], specs: { soldAs: "pair" } },
    "f.json",
    { slug: "x", offers: [{ retailer: "New", price: 95, url: "https://n/1", checkedAt: "2026-12-16T10:00:00Z", quantity: 2 }] },
    { now, maxAgeDays: 21 },
    [],
  );
  assert(c2 && c2.next.priceCheckedAt === "2026-12-01", "unchecked old prices keep the old date");

  // End to end on a copy of the real catalog.
  const tmp = await mkdtemp(join(tmpdir(), "enrich-selftest-"));
  try {
    const cat = join(tmp, "catalog");
    await cp(join(ROOT, "data", "catalog"), cat, { recursive: true });
    const enrichmentDir = join(ROOT, "data", "enrichment");
    const p1 = await plan({ catalogDir: cat, enrichmentDir });
    const r1 = await applyPlan(p1);
    const after1 = await loadCatalogFiles(cat);
    const bad = validate(after1);
    const badOrig = validate(await loadCatalogFiles(join(ROOT, "data", "catalog")));
    assert([...bad].every((s) => badOrig.has(s)), "apply introduced invalid rows");
    for (const f of after1) JSON.parse(f.text);
    const p2 = await plan({ catalogDir: cat, enrichmentDir });
    assert(p2.changes.length === 0, `second run is a no-op, got ${p2.changes.length} changes: ${p2.changes.map((c) => c.slug).join(", ")}`);
    // Untouched rows keep their exact text.
    const orig = await loadCatalogFiles(join(ROOT, "data", "catalog"));
    const touched = new Set(p1.changes.map((c) => c.slug));
    for (const f of orig) {
      const a = after1.find((x) => x.file === f.file)!;
      const so = elementSpans(f.text);
      const sa = elementSpans(a.text);
      assert(so.length === sa.length, `${f.file}: row count changed`);
      so.forEach((sp, i) => {
        const before = f.text.slice(sp.start, sp.end);
        const slug = (JSON.parse(before) as Row).slug;
        if (!touched.has(slug)) assert(before === a.text.slice(sa[i]!.start, sa[i]!.end), `${f.file}: untouched row ${slug} changed`);
      });
    }
    // Concurrency guard: a file edited after planning is skipped.
    await cp(join(ROOT, "data", "catalog"), join(tmp, "catalog2"), { recursive: true });
    const p4 = await plan({ catalogDir: join(tmp, "catalog2"), enrichmentDir });
    const target = [...p4.texts.entries()].find(([, t]) => t.after !== t.before);
    if (target) {
      await Bun.write(target[1].path, target[1].before + "\n");
      const r4 = await applyPlan(p4);
      assert(r4.skipped.includes(target[0]), "file changed after planning is skipped");
    }
    console.log(
      `self-test ok: ${p1.changes.length} rows in ${r1.written.length} files merged on a copy, second run no-op, untouched rows byte-identical`,
    );
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}

// --- CLI ----------------------------------------------------------------------

if (import.meta.main) {
  const argv = process.argv.slice(2);
  let apply = false;
  let json = false;
  let test = false;
  let maxAgeDays = 21;
  let catalogDir = join(ROOT, "data", "catalog");
  let enrichmentDir = join(ROOT, "data", "enrichment");
  const slugs = new Set<string>();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    const val = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${a} needs a value`);
      return v;
    };
    if (a === "--apply") apply = true;
    else if (a === "--dry-run") apply = false;
    else if (a === "--json") json = true;
    else if (a === "--self-test") test = true;
    else if (a === "--slug") slugs.add(val());
    else if (a === "--max-age-days") maxAgeDays = Number(val());
    else if (a === "--catalog-dir") catalogDir = resolve(val());
    else if (a === "--enrichment-dir") enrichmentDir = resolve(val());
    else throw new Error(`Unknown argument: ${a}`);
  }

  if (test) {
    await selfTest();
    process.exit(0);
  }

  const p = await plan({ catalogDir, enrichmentDir, slugs, maxAgeDays });
  if (json) {
    const { texts: _texts, ...rest } = p;
    console.log(JSON.stringify(rest, null, 2));
  } else {
    console.log(formatPlan(p));
  }
  if (apply) {
    const r = await applyPlan(p);
    console.log(`\nWrote ${r.written.length} files${r.written.length ? `: ${r.written.join(", ")}` : ""}.`);
    if (r.skipped.length) {
      console.log(`Skipped (changed on disk since planning, run again): ${r.skipped.join(", ")}`);
      process.exit(2);
    }
  } else if (!json) {
    console.log("\nDry run. Pass --apply to write.");
  }
}
