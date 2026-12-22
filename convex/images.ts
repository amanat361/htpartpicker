/**
 * Self-hosted product images, driven by scripts/ingest-images.ts through
 * `bunx convex run`. Internal only: not callable from clients.
 *
 * Flow: `generateUploadUrls` hands out short-lived upload URLs, the script
 * POSTs each normalized WebP to one, then `setProductImage` (main photo) or
 * `setFinishImage` (a finish's photo) points the product at the stored file,
 * remembering the source URL and deleting the copy it replaces. The daily
 * uploads sweep (convex/uploads.ts) skips files a product points at.
 */
import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import { mainPhotoIsCurrent, productImageUrl } from "./lib/productImage";

const MAX_URLS = 100;

/** `count` (default 1) upload URLs, each good for one POST within an hour. */
export const generateUploadUrls = internalMutation({
  args: { count: v.optional(v.number()) },
  returns: v.array(v.string()),
  handler: async (ctx, { count = 1 }) => {
    const n = Math.max(1, Math.min(MAX_URLS, Math.floor(count)));
    const urls: string[] = [];
    for (let i = 0; i < n; i++) urls.push(await ctx.storage.generateUploadUrl());
    return urls;
  },
});

/**
 * Point product `slug` at an uploaded image made from `source`. Deletes the previously stored
 * copy when it is replaced. If the product is gone, deletes the new file so
 * it isn't orphaned.
 */
export const setProductImage = internalMutation({
  args: { slug: v.string(), source: v.string(), storageId: v.id("_storage") },
  returns: v.union(v.literal("ok"), v.literal("unknown-product"), v.literal("missing-file")),
  handler: async (ctx, { slug, source, storageId }) => {
    if ((await ctx.db.system.get("_storage", storageId)) === null) return "missing-file";
    const product = await ctx.db
      .query("products")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (product === null) {
      await ctx.storage.delete(storageId);
      return "unknown-product";
    }
    const previous = product.imageStorageId;
    await ctx.db.patch("products", product._id, { imageStorageId: storageId, imageSource: source });
    if (previous !== undefined && previous !== storageId && (await ctx.db.system.get("_storage", previous)) !== null) {
      await ctx.storage.delete(previous);
    }
    return "ok";
  },
});

/**
 * Store an uploaded copy of a finish photo, by its source URL. If no finish
 * of the product uses that URL any more, deletes the new file.
 */
export const setFinishImage = internalMutation({
  args: { slug: v.string(), source: v.string(), storageId: v.id("_storage") },
  returns: v.union(v.literal("ok"), v.literal("unknown-finish"), v.literal("missing-file")),
  handler: async (ctx, { slug, source, storageId }) => {
    if ((await ctx.db.system.get("_storage", storageId)) === null) return "missing-file";
    const product = await ctx.db
      .query("products")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (product === null || !product.finishes?.some((f) => f.imageUrl === source)) {
      await ctx.storage.delete(storageId);
      return "unknown-finish";
    }
    const existing = await ctx.db
      .query("finishImages")
      .withIndex("by_product", (q) => q.eq("productId", product._id).eq("source", source))
      .first();
    if (existing === null) {
      await ctx.db.insert("finishImages", { productId: product._id, source, storageId });
    } else {
      await ctx.db.patch("finishImages", existing._id, { storageId });
      if (existing.storageId !== storageId && (await ctx.db.system.get("_storage", existing.storageId)) !== null) {
        await ctx.storage.delete(existing.storageId);
      }
    }
    return "ok";
  },
});

/**
 * Every product with its source photo URLs and whether an up-to-date stored
 * copy exists (`hasStored` is false when the copy came from an older URL).
 * Finish photos that are the main photo, or repeat, are left out.
 */
export const listSources = internalQuery({
  args: {},
  returns: v.array(
    v.object({
      slug: v.string(),
      imageUrl: v.union(v.string(), v.null()),
      hasStored: v.boolean(),
      finishes: v.array(v.object({ imageUrl: v.string(), hasStored: v.boolean() })),
    }),
  ),
  handler: async (ctx) => {
    const stored = new Set<string>();
    for await (const row of ctx.db.query("finishImages")) stored.add(`${row.productId} ${row.source}`);
    const out = [];
    for await (const p of ctx.db.query("products")) {
      const sources = new Set((p.finishes ?? []).flatMap((f) => f.imageUrl ?? []));
      if (p.imageUrl !== null) sources.delete(p.imageUrl);
      out.push({
        slug: p.slug,
        imageUrl: p.imageUrl,
        hasStored: mainPhotoIsCurrent(p),
        finishes: [...sources].map((imageUrl) => ({ imageUrl, hasStored: stored.has(`${p._id} ${imageUrl}`) })),
      });
    }
    return out.sort((a, b) => a.slug.localeCompare(b.slug));
  },
});

/** Served image URL of every product that has a stored copy, for contact sheets. */
export const listStored = internalQuery({
  args: {},
  returns: v.array(v.object({ slug: v.string(), url: v.string() })),
  handler: async (ctx) => {
    const out: { slug: string; url: string }[] = [];
    for await (const p of ctx.db.query("products")) {
      if (p.imageStorageId === undefined) continue;
      const url = await productImageUrl(ctx, p);
      if (url !== null && url !== p.imageUrl) out.push({ slug: p.slug, url });
    }
    return out.sort((a, b) => a.slug.localeCompare(b.slug));
  },
});
