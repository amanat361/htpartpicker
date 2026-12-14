import { v } from "convex/values";
import { query } from "./_generated/server";
import { CATEGORY_KEYS, type Category } from "../lib/catalog/types";

/**
 * Visible products per category, for the /products index. The catalog is a bounded, researched
 * list (a few hundred rows, written only by the seed script and the admin editor), and the Next
 * side caches this result for hours (`use cache`), so an index scan per category is cheap here.
 * If the catalog grows into the thousands, move this to @convex-dev/aggregate.
 */
export const categoryCounts = query({
  args: {},
  returns: v.array(v.object({ category: v.string(), count: v.number() })),
  handler: async (ctx) => {
    const out: { category: Category; count: number }[] = [];
    for (const category of CATEGORY_KEYS) {
      let count = 0;
      for await (const p of ctx.db.query("products").withIndex("by_category", (q) => q.eq("category", category))) {
        if (!p.hidden) count++;
      }
      out.push({ category, count });
    }
    return out;
  },
});
