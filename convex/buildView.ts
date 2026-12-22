/**
 * Build list reads and the few writes convex/builds.ts doesn't cover.
 *
 * - `current`: the viewer's current build (the id the client remembers, else
 *   their most recently edited build) with its products joined, in one
 *   subscription so the header and the build page share it.
 * - `shared`: a build by share id for /b/<shareId>, with the owner's display
 *   name when the build is public.
 * - `setSoundbarSetup`: switch a build to the "soundbar" layout, which
 *   builds.setLayout rejects because it isn't a channel layout.
 */
import { ConvexError, v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { toBuildProduct, vLeanProduct } from "./products";
import { requireViewerId, viewerId } from "./lib/session";
import { vBuild } from "./schema";

/** Layout value for a soundbar-based system (no receiver, no separate speakers). */
export const SOUNDBAR_LAYOUT = "soundbar";

const vView = v.object({
  build: vBuild,
  isOwner: v.boolean(),
  /** Lean rows for every product in `build.items` (deduped, missing ones dropped). */
  products: v.array(vLeanProduct),
});

async function productsOf(ctx: QueryCtx, build: Doc<"builds">) {
  const ids = [...new Set(build.items.map((i) => i.productId))];
  const docs = await Promise.all(ids.map((id) => ctx.db.get("products", id)));
  const out = [];
  for (const p of docs) if (p !== null) out.push(await toBuildProduct(ctx, p));
  return out;
}

/**
 * The viewer's current build. `preferredId` is the id the client remembers
 * (any string; ignored when it isn't one of the viewer's builds). Falls back
 * to the viewer's most recently edited build; null when they have none.
 */
export const current = query({
  args: { preferredId: v.optional(v.string()) },
  returns: v.union(vView, v.null()),
  handler: async (ctx, { preferredId }) => {
    const userId = await viewerId(ctx);
    if (userId === null) return null;
    let build: Doc<"builds"> | null = null;
    if (preferredId !== undefined) {
      const id = ctx.db.normalizeId("builds", preferredId);
      const doc = id === null ? null : await ctx.db.get("builds", id);
      if (doc !== null && doc.ownerId === userId) build = doc;
    }
    if (build === null) {
      build = await ctx.db
        .query("builds")
        .withIndex("by_owner", (q) => q.eq("ownerId", userId))
        .order("desc")
        .first();
    }
    if (build === null) return null;
    return { build, isOwner: true, products: await productsOf(ctx, build) };
  },
});

/** A build by share id; null when missing or private to someone else. */
export const shared = query({
  args: { shareId: v.string() },
  returns: v.union(
    v.object({
      build: vBuild,
      isOwner: v.boolean(),
      products: v.array(vLeanProduct),
      /** Display name of the owner, only for public builds. */
      ownerName: v.union(v.string(), v.null()),
    }),
    v.null(),
  ),
  handler: async (ctx, { shareId }) => {
    const userId = await viewerId(ctx);
    const build = await ctx.db
      .query("builds")
      .withIndex("by_shareId", (q) => q.eq("shareId", shareId))
      .unique();
    if (build === null) return null;
    const isOwner = build.ownerId === userId;
    if (build.visibility === "private" && !isOwner) return null;
    let ownerName: string | null = null;
    if (build.visibility === "public") {
      const owner = await ctx.db.get("users", build.ownerId);
      ownerName = owner?.displayName ?? null;
    }
    return { build, isOwner, products: await productsOf(ctx, build), ownerName };
  },
});

/** Switch a build to a soundbar setup. Parts stay; the build list hides what no longer applies. */
export const setSoundbarSetup = mutation({
  args: { id: v.id("builds") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const userId = await requireViewerId(ctx);
    const build = await ctx.db.get("builds", id);
    if (build === null) throw new ConvexError({ code: "NOT_FOUND", message: "Build not found." });
    if (build.ownerId !== userId) {
      throw new ConvexError({ code: "FORBIDDEN", message: "This build belongs to someone else." });
    }
    await ctx.db.patch("builds", id, { layout: SOUNDBAR_LAYOUT, updatedAt: Date.now() });
    return null;
  },
});

