/**
 * The one place a product's image URLs are chosen for the client: the
 * self-hosted copy in Convex storage (written by scripts/ingest-images.ts)
 * when there is one, else the catalog's source URL. Every query that returns
 * a product image goes through this, so the site never hotlinks a retailer
 * CDN once a product has been ingested.
 *
 * Main photo: `products.imageStorageId`. Finish photos: the `finishImages`
 * table, by source URL. A finish that uses the main photo shares its copy.
 */
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { resolveFinish, type Finish } from "../../lib/catalog/finish";

type ReadCtx = Pick<QueryCtx, "db" | "storage">;

/** True when the stored main photo was made from the current `imageUrl`. */
export function mainPhotoIsCurrent(p: Pick<Doc<"products">, "imageStorageId" | "imageSource" | "imageUrl">): boolean {
  return p.imageStorageId !== undefined && (p.imageSource === undefined || p.imageSource === p.imageUrl);
}

export async function productImageUrl(
  ctx: Pick<QueryCtx, "storage">,
  p: Pick<Doc<"products">, "imageStorageId" | "imageUrl">,
): Promise<string | null> {
  if (p.imageStorageId !== undefined) {
    const url = await ctx.storage.getUrl(p.imageStorageId);
    if (url !== null) return url;
  }
  return p.imageUrl;
}

/** The served URL for one of the product's finish photos. */
async function finishPhotoUrl(ctx: ReadCtx, p: Doc<"products">, source: string): Promise<string> {
  if (source === p.imageUrl) {
    return mainPhotoIsCurrent(p) ? ((await productImageUrl(ctx, p)) ?? source) : source;
  }
  const copy = await ctx.db
    .query("finishImages")
    .withIndex("by_product", (q) => q.eq("productId", p._id).eq("source", source))
    .first();
  return (copy === null ? null : await ctx.storage.getUrl(copy.storageId)) ?? source;
}

/** The product's finishes with served photo URLs; undefined when it has none. */
export async function productFinishes(ctx: ReadCtx, p: Doc<"products">): Promise<Finish[] | undefined> {
  if (p.finishes === undefined) return undefined;
  return await Promise.all(
    p.finishes.map(async (f) => (f.imageUrl === undefined ? f : { ...f, imageUrl: await finishPhotoUrl(ctx, p, f.imageUrl) })),
  );
}

/** The one photo a build shows for a product in a chosen finish. */
export async function chosenImageUrl(ctx: ReadCtx, p: Doc<"products">, finish: string | undefined): Promise<string | null> {
  const source = resolveFinish({ finishes: p.finishes }, finish).imageUrl;
  return source === null ? await productImageUrl(ctx, p) : await finishPhotoUrl(ctx, p, source);
}

/** Delete stored finish photos whose source URL no finish in `keep` uses (all of them by default). */
export async function pruneFinishImages(
  ctx: MutationCtx,
  productId: Id<"products">,
  keep: readonly Finish[] = [],
): Promise<void> {
  const sources = new Set(keep.map((f) => f.imageUrl));
  const rows = await ctx.db
    .query("finishImages")
    .withIndex("by_product", (q) => q.eq("productId", productId))
    .collect();
  for (const row of rows) {
    if (sources.has(row.source)) continue;
    if ((await ctx.db.system.get("_storage", row.storageId)) !== null) await ctx.storage.delete(row.storageId);
    await ctx.db.delete("finishImages", row._id);
  }
}
