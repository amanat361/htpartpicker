/**
 * The one place a product's image URL is chosen for the client: the
 * self-hosted copy in Convex storage (written by scripts/ingest-images.ts)
 * when there is one, else the catalog's source imageUrl. Every query that
 * returns a product image goes through this, so the site never hotlinks a
 * retailer CDN once a product has been ingested.
 *
 * One `storage.getUrl` per row; fine at catalog scale (a few hundred rows).
 */
import type { Doc } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";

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
