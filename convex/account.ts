/**
 * Account page and sign-in helpers. Build list, rename, duplicate, delete and
 * visibility live in convex/builds.ts (listMine, rename, duplicate, delete,
 * setVisibility); display name in convex/users.ts (setDisplayName); password
 * change in convex/auth.ts (changePassword).
 */
import { v } from "convex/values";
import { query } from "./_generated/server";
import { viewerId } from "./lib/session";

/**
 * What an anonymous visitor would bring into an account if they signed up or
 * signed in now: their build count and the most recent names. Zero for
 * signed-out visitors, accounts and merged anonymous sessions. Reads only
 * build rows (no products), so the sign-in page stays cheap.
 */
export const carryOver = query({
  args: {},
  returns: v.object({ builds: v.number(), names: v.array(v.string()) }),
  handler: async (ctx) => {
    const id = await viewerId(ctx);
    if (id === null) return { builds: 0, names: [] };
    const user = await ctx.db.get("users", id);
    if (user === null || user.isAnonymous !== true || user.mergedInto !== undefined) {
      return { builds: 0, names: [] };
    }
    const builds = await ctx.db
      .query("builds")
      .withIndex("by_owner", (q) => q.eq("ownerId", id))
      .order("desc")
      .take(101);
    return { builds: builds.length, names: builds.slice(0, 3).map((b) => b.name) };
  },
});
