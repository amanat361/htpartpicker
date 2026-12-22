import { v, type Infer } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { query, type QueryCtx } from "./_generated/server";
import { productFields, vCategory, vFinish, vTier } from "./schema";
import { productFinishes, productImageUrl } from "./lib/productImage";

/**
 * A product row for tables, build lists and pickers: everything the browse
 * table columns and facets read (including specs), without the long text and
 * the retailer list.
 */
export const vLeanProduct = v.object({
  _id: v.id("products"),
  slug: v.string(),
  category: vCategory,
  brand: v.string(),
  model: v.string(),
  name: v.string(),
  family: v.union(v.string(), v.null()),
  releaseYear: v.union(v.number(), v.null()),
  tier: vTier,
  msrp: v.union(v.number(), v.null()),
  bestPrice: v.union(v.number(), v.null()),
  /** Retailer with the best price, null when the price is msrp. */
  bestRetailer: v.union(v.string(), v.null()),
  /** That retailer's page for the product; build lists link to it. */
  bestUrl: v.optional(v.string()),
  priceCount: v.number(),
  /** Uploaded image if any, else the catalog imageUrl. */
  imageUrl: v.union(v.string(), v.null()),
  specs: v.record(v.string(), v.any()),
  /** Only on the products of a build (`toBuildProduct`); lists stay lean. */
  finishes: v.optional(v.array(vFinish)),
  hidden: v.boolean(),
});

/** The full product for its page. */
export const vFullProduct = v.object({
  _id: v.id("products"),
  _creationTime: v.number(),
  ...productFields,
  imageUrl: v.union(v.string(), v.null()),
  bestPrice: v.union(v.number(), v.null()),
  hidden: v.boolean(),
});

export async function toLean(ctx: QueryCtx, p: Doc<"products">): Promise<Infer<typeof vLeanProduct>> {
  let bestRetailer: string | null = null;
  let bestUrl: string | undefined;
  let best = Infinity;
  for (const x of p.prices) {
    if (x.price < best) {
      best = x.price;
      bestRetailer = x.retailer;
      bestUrl = x.url;
    }
  }
  return {
    _id: p._id,
    slug: p.slug,
    category: p.category,
    brand: p.brand,
    model: p.model,
    name: p.name,
    family: p.family,
    releaseYear: p.releaseYear,
    tier: p.tier,
    msrp: p.msrp,
    bestPrice: p.bestPrice,
    bestRetailer,
    ...(bestUrl ? { bestUrl } : {}),
    priceCount: p.prices.length,
    imageUrl: await productImageUrl(ctx, p),
    specs: p.specs,
    hidden: p.hidden,
  };
}

/** A lean row plus its finishes (served photo URLs), for the parts of a build. */
export async function toBuildProduct(ctx: QueryCtx, p: Doc<"products">): Promise<Infer<typeof vLeanProduct>> {
  const finishes = await productFinishes(ctx, p);
  return { ...(await toLean(ctx, p)), ...(finishes ? { finishes } : {}) };
}

async function toFull(ctx: QueryCtx, p: Doc<"products">) {
  const finishes = await productFinishes(ctx, p);
  return {
    _id: p._id,
    _creationTime: p._creationTime,
    slug: p.slug,
    category: p.category,
    brand: p.brand,
    model: p.model,
    name: p.name,
    family: p.family,
    releaseYear: p.releaseYear,
    msrp: p.msrp,
    prices: [...p.prices].sort((a, b) => a.price - b.price),
    priceCheckedAt: p.priceCheckedAt,
    productUrl: p.productUrl,
    imageUrl: await productImageUrl(ctx, p),
    summary: p.summary,
    highlights: p.highlights,
    tier: p.tier,
    specs: p.specs,
    ...(finishes ? { finishes } : {}),
    bestPrice: p.bestPrice,
    hidden: p.hidden,
  };
}

/** Priced rows by ascending price, then unpriced rows. */
function byPrice(a: { bestPrice: number | null; name: string }, b: { bestPrice: number | null; name: string }) {
  if (a.bestPrice === null && b.bestPrice === null) return a.name.localeCompare(b.name);
  if (a.bestPrice === null) return 1;
  if (b.bestPrice === null) return -1;
  return a.bestPrice - b.bestPrice || a.name.localeCompare(b.name);
}

/** Every visible product in a category, cheapest first (unpriced last). */
export const listByCategory = query({
  args: { category: vCategory },
  returns: v.array(vLeanProduct),
  handler: async (ctx, { category }) => {
    const rows = await ctx.db
      .query("products")
      .withIndex("by_category", (q) => q.eq("category", category))
      .collect();
    const visible = rows.filter((p) => !p.hidden);
    const lean = await Promise.all(visible.map((p) => toLean(ctx, p)));
    return lean.sort(byPrice);
  },
});

/** One product by slug; null when missing or hidden. */
export const getBySlug = query({
  args: { slug: v.string() },
  returns: v.union(vFullProduct, v.null()),
  handler: async (ctx, { slug }) => {
    const p = await ctx.db
      .query("products")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (p === null || p.hidden) return null;
    return await toFull(ctx, p);
  },
});

/** Lean rows for a known set of slugs (homepage starter builds); missing or hidden ones are left out. */
export const bySlugs = query({
  args: { slugs: v.array(v.string()) },
  returns: v.array(vLeanProduct),
  handler: async (ctx, { slugs }) => {
    if (slugs.length > 200) throw new Error("Too many slugs");
    const rows = await Promise.all(
      slugs.map((slug) =>
        ctx.db
          .query("products")
          .withIndex("by_slug", (q) => q.eq("slug", slug))
          .unique(),
      ),
    );
    const visible = rows.filter((p) => p !== null).filter((p) => !p.hidden);
    return await Promise.all(visible.map((p) => toLean(ctx, p)));
  },
});

/** Sizes/finishes of one model line, smallest first. */
export const getFamily = query({
  args: { family: v.string() },
  returns: v.array(vLeanProduct),
  handler: async (ctx, { family }) => {
    const rows = await ctx.db
      .query("products")
      .withIndex("by_family", (q) => q.eq("family", family))
      .collect();
    const size = (p: Doc<"products">): number => {
      const s = p.specs as Record<string, unknown>;
      const n = s.sizeIn ?? s.diagonalIn ?? s.driverIn;
      return typeof n === "number" ? n : 0;
    };
    const visible = rows.filter((p) => !p.hidden).sort((a, b) => size(a) - size(b) || a.name.localeCompare(b.name));
    return await Promise.all(visible.map((p) => toLean(ctx, p)));
  },
});

/**
 * Re-rank full-text hits: each query word scores most when it is in the model number, then the
 * name, then the brand. Ties keep the search index's own relevance order.
 */
function rankSearch(rows: Doc<"products">[], term: string): Doc<"products">[] {
  const words = term.split(/\s+/).filter(Boolean);
  const compact = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
  const score = (p: Doc<"products">) => {
    const model = compact(p.model);
    const name = p.name.toLowerCase();
    const brand = p.brand.toLowerCase();
    let s = 0;
    for (const w of words) {
      const cw = compact(w);
      if (cw && model.includes(cw)) s += 4;
      else if (name.includes(w)) s += 2;
      else if (brand.includes(w)) s += 1;
    }
    return s;
  };
  return rows
    .map((p, i) => ({ p, i, s: score(p) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.p);
}

/** Full-text search over brand, model and name. Empty term returns []. */
export const search = query({
  args: {
    term: v.string(),
    category: v.optional(vCategory),
    limit: v.optional(v.number()),
  },
  returns: v.array(vLeanProduct),
  handler: async (ctx, { term, category, limit }) => {
    const t = term.trim().toLowerCase();
    if (t.length === 0) return [];
    const take = Math.min(Math.max(1, Math.floor(limit ?? 20)), 50);
    // Read a wider pool, then rank model-number hits above brand-only ones: "denon 3800" should
    // put the AVR-X3800H first, not every Denon that happens to say "denon" twice.
    const pool = await ctx.db
      .query("products")
      .withSearchIndex("search", (q) => {
        const base = q.search("searchText", t).eq("hidden", false);
        return category === undefined ? base : base.eq("category", category);
      })
      .take(Math.max(take, 50));
    const rows = rankSearch(pool, t).slice(0, take);
    return await Promise.all(rows.map((p) => toLean(ctx, p)));
  },
});

/**
 * Products by id, in the order given; null for ids that no longer exist.
 * Hidden products are returned (a build may still hold one), flagged.
 */
export const getMany = query({
  args: { ids: v.array(v.id("products")) },
  returns: v.array(v.union(vLeanProduct, v.null())),
  handler: async (ctx, { ids }) => {
    if (ids.length > 200) throw new Error("Too many ids");
    return await Promise.all(
      ids.map(async (id) => {
        const p = await ctx.db.get("products", id);
        return p === null ? null : await toLean(ctx, p);
      }),
    );
  },
});
