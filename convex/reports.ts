/**
 * "Report a mistake" on product pages. Anyone with a session can send one, the silent anonymous
 * session included (the client makes it on send). Admins see the open ones above the catalog.
 */
import { HOUR, RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError, v } from "convex/values";
import { components } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import { vReportKind } from "./schema";
import { requireAdmin, requireViewerId } from "./lib/session";

const MAX_NOTE = 1000;

const limits = new RateLimiter(components.rateLimiter, {
  reportPerUser: { kind: "token bucket", rate: 10, period: HOUR },
  // Anonymous sessions are free to make, so the whole site has a ceiling too.
  reportGlobal: { kind: "token bucket", rate: 200, period: HOUR },
});

export const submit = mutation({
  args: { productId: v.id("products"), kind: vReportKind, note: v.string() },
  returns: v.null(),
  handler: async (ctx, { productId, kind, note }) => {
    const userId = await requireViewerId(ctx);
    const text = note.trim();
    if (text.length === 0) throw new ConvexError({ code: "INVALID", message: "Tell us what’s wrong." });
    if (text.length > MAX_NOTE) throw new ConvexError({ code: "INVALID", message: "Keep it under 1,000 characters." });
    if ((await ctx.db.get("products", productId)) === null) {
      throw new ConvexError({ code: "NOT_FOUND", message: "This part is no longer in the catalog." });
    }
    const mine = await limits.limit(ctx, "reportPerUser", { key: userId });
    const all = mine.ok ? await limits.limit(ctx, "reportGlobal") : mine;
    if (!all.ok) {
      throw new ConvexError({ code: "RATE_LIMITED", message: "That’s a lot of reports. Try again in an hour." });
    }
    await ctx.db.insert("reports", { productId, kind, note: text, status: "open", createdAt: Date.now() });
    return null;
  },
});

/** Open reports, oldest first. Admins only. */
export const listOpen = query({
  args: {},
  returns: v.array(
    v.object({
      id: v.id("reports"),
      productId: v.id("products"),
      productName: v.string(),
      kind: vReportKind,
      note: v.string(),
      createdAt: v.number(),
    }),
  ),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const rows = await ctx.db
      .query("reports")
      .withIndex("by_status", (q) => q.eq("status", "open"))
      .take(100);
    return await Promise.all(
      rows.map(async (r) => ({
        id: r._id,
        productId: r.productId,
        productName: (await ctx.db.get("products", r.productId))?.name ?? "Deleted product",
        kind: r.kind,
        note: r.note,
        createdAt: r.createdAt,
      })),
    );
  },
});

export const markDone = mutation({
  args: { reportId: v.id("reports") },
  returns: v.null(),
  handler: async (ctx, { reportId }) => {
    await requireAdmin(ctx);
    if ((await ctx.db.get("reports", reportId)) !== null) await ctx.db.patch("reports", reportId, { status: "done" });
    return null;
  },
});
