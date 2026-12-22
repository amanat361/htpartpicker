/**
 * Catalog import, driven by scripts/seed.ts through `bunx convex run`.
 * Internal only: not callable from clients.
 */
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { internalMutation, internalQuery } from "./_generated/server";
import { productFields } from "./schema";
import { catalogProductSchema } from "../lib/catalog/schemas";
import { computeBestPrice, computeSearchText } from "../lib/catalog/types";
import { pruneFinishImages } from "./lib/productImage";

const MAX_BATCH = 100;

/** JSON with object keys sorted, for change detection. */
function stableStringify(value: unknown): string {
  return JSON.stringify(value, (_key, val: unknown) =>
    val !== null && typeof val === "object" && !Array.isArray(val)
      ? Object.fromEntries(Object.entries(val as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
      : val,
  );
}

/**
 * Upsert a batch of products by slug. Each row is re-validated with the
 * catalog zod schema; invalid rows are skipped and reported, never written.
 * Keeps `hidden` and `imageStorageId` of existing rows (admin/image pipeline
 * state), recomputes bestPrice and searchText. When a row's imageUrl changes,
 * the old stored copy stays up until scripts/ingest-images.ts replaces it;
 * it is dropped only when the row has no photo any more.
 */
export const importBatch = internalMutation({
  args: { products: v.array(v.object(productFields)) },
  returns: v.object({
    inserted: v.number(),
    updated: v.number(),
    unchanged: v.number(),
    invalid: v.array(v.object({ slug: v.string(), error: v.string() })),
  }),
  handler: async (ctx, { products }) => {
    if (products.length > MAX_BATCH) {
      throw new Error(`Batch too large (${products.length} > ${MAX_BATCH})`);
    }
    let inserted = 0;
    let updated = 0;
    let unchanged = 0;
    const invalid: { slug: string; error: string }[] = [];

    for (const raw of products) {
      const parsed = catalogProductSchema.safeParse(raw);
      if (!parsed.success) {
        invalid.push({
          slug: raw.slug,
          error: parsed.error.issues
            .map((i) => `${i.path.join(".")}: ${i.message}`)
            .join("; "),
        });
        continue;
      }
      const p = parsed.data;
      const row = {
        slug: p.slug,
        category: p.category,
        brand: p.brand,
        model: p.model,
        name: p.name,
        family: p.family,
        releaseYear: p.releaseYear,
        msrp: p.msrp,
        prices: p.prices,
        priceCheckedAt: p.priceCheckedAt,
        productUrl: p.productUrl,
        imageUrl: p.imageUrl,
        summary: p.summary,
        highlights: p.highlights,
        tier: p.tier,
        specs: p.specs as Record<string, unknown>,
        finishes: p.finishes,
        bestPrice: computeBestPrice(p),
        searchText: computeSearchText(p),
      };

      const existing = await ctx.db
        .query("products")
        .withIndex("by_slug", (q) => q.eq("slug", p.slug))
        .unique();
      if (existing === null) {
        await ctx.db.insert("products", { ...row, hidden: false });
        inserted++;
        continue;
      }
      const current = Object.fromEntries(
        Object.keys(row).map((k) => [k, (existing as Record<string, unknown>)[k]]),
      );
      if (stableStringify(current) === stableStringify(row)) {
        unchanged++;
        continue;
      }
      const patch: Partial<Doc<"products">> = { ...row };
      if (existing.imageStorageId !== undefined && existing.imageUrl !== row.imageUrl) {
        if (row.imageUrl === null) {
          await ctx.storage.delete(existing.imageStorageId);
          patch.imageStorageId = undefined;
          patch.imageSource = undefined;
        } else {
          // Copies made before imageSource existed came from the old imageUrl.
          patch.imageSource = existing.imageSource ?? existing.imageUrl ?? undefined;
        }
      }
      await ctx.db.patch("products", existing._id, patch);
      if (existing.finishes !== undefined) await pruneFinishImages(ctx, existing._id, row.finishes);
      updated++;
    }
    return { inserted, updated, unchanged, invalid };
  },
});

/**
 * Delete up to `limit` products (default 200). Call repeatedly until it
 * returns 0. Builds that referenced them will show the part as missing.
 */
export const wipeProducts = internalMutation({
  args: { limit: v.optional(v.number()) },
  returns: v.number(),
  handler: async (ctx, { limit }) => {
    const rows = await ctx.db.query("products").take(Math.min(limit ?? 200, 1000));
    for (const r of rows) {
      if (r.imageStorageId !== undefined) await ctx.storage.delete(r.imageStorageId);
      await pruneFinishImages(ctx, r._id);
      await ctx.db.delete("products", r._id);
    }
    return rows.length;
  },
});

/** Product counts per category, for the seed report. */
export const counts = internalQuery({
  args: {},
  returns: v.record(v.string(), v.number()),
  handler: async (ctx) => {
    const out: Record<string, number> = {};
    for await (const p of ctx.db.query("products")) {
      out[p.category] = (out[p.category] ?? 0) + 1;
    }
    return out;
  },
});
