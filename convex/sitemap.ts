import { v } from "convex/values";
import { query } from "./_generated/server";

/**
 * The public URLs for app/sitemap.ts: every visible product slug and every public build's share
 * id. Next caches the result for hours, so one scan of the bounded catalog and an index range over
 * public buildStats is cheap. Builds are capped so the sitemap stays a single file.
 */
const MAX_BUILDS = 5000;

export const entries = query({
  args: {},
  returns: v.object({
    products: v.array(v.object({ slug: v.string() })),
    builds: v.array(v.object({ shareId: v.string(), updatedAt: v.number() })),
  }),
  handler: async (ctx) => {
    const products: { slug: string }[] = [];
    for await (const p of ctx.db.query("products")) {
      if (!p.hidden) products.push({ slug: p.slug });
    }
    const builds: { shareId: string; updatedAt: number }[] = [];
    const stats = await ctx.db
      .query("buildStats")
      .withIndex("by_visibility_published", (q) => q.eq("visibility", "public"))
      .order("desc")
      .take(MAX_BUILDS);
    for (const s of stats) {
      const build = await ctx.db.get("builds", s.buildId);
      if (build === null || build.visibility !== "public") continue;
      builds.push({ shareId: build.shareId, updatedAt: build.updatedAt });
    }
    return { products, builds };
  },
});
