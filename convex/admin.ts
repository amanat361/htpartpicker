/**
 * Catalog admin: list, edit, create, hide/unhide products.
 *
 * Every function checks the caller's role (users.role === "admin"). Make a
 * user admin from the CLI (the account must exist first):
 *   bunx convex run users:setRole '{"email":"you@example.com","role":"admin"}'
 *
 * Writes are validated with the same zod schema the seed pipeline uses
 * (`catalogProductSchema` in lib/catalog/types.ts) and recompute bestPrice
 * and searchText with the same helpers, so an edited row is
 * indistinguishable from a seeded one. Invalid input comes back as a list of
 * field issues (path + plain message) instead of a throw, so the editor can
 * show each one next to its field.
 */
import { ConvexError, v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { catalogProductSchema } from "../lib/catalog/schemas";
import { computeBestPrice, computeSearchText, type CatalogProduct } from "../lib/catalog/types";
import { productImageUrl, pruneFinishImages } from "./lib/productImage";
import { requireAdmin, viewerId } from "./lib/session";
import { productFields, vCategory, vTier } from "./schema";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** True when the caller is a signed-in admin. Never throws. */
async function isAdminCtx(ctx: QueryCtx | MutationCtx): Promise<boolean> {
  const id = await viewerId(ctx);
  if (id === null) return false;
  const user = await ctx.db.get("users", id);
  return user !== null && user.mergedInto === undefined && user.role === "admin";
}

const vIssue = v.object({ path: v.string(), message: v.string() });

type Issue = { path: string; message: string };

/** zod issues -> "specs.sizeIn": "Must be greater than 0". */
function issuesOf(error: { issues: { path: PropertyKey[]; message: string }[] }): Issue[] {
  return error.issues.map((i) => ({
    path: i.path.map(String).join("."),
    message: i.message,
  }));
}

/** The stored row for a validated catalog product (same shape as convex/seed.ts writes). */
function rowOf(p: CatalogProduct) {
  return {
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
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

/** Whether the viewer may open /admin. Everyone else gets a 404 page. */
export const isAdmin = query({
  args: {},
  returns: v.boolean(),
  handler: async (ctx) => await isAdminCtx(ctx),
});

const vAdminRow = v.object({
  _id: v.id("products"),
  slug: v.string(),
  category: vCategory,
  brand: v.string(),
  model: v.string(),
  name: v.string(),
  tier: vTier,
  releaseYear: v.union(v.number(), v.null()),
  msrp: v.union(v.number(), v.null()),
  bestPrice: v.union(v.number(), v.null()),
  priceCount: v.number(),
  priceCheckedAt: v.string(),
  imageUrl: v.union(v.string(), v.null()),
  hidden: v.boolean(),
});

/**
 * Every product, hidden ones included, for the admin table (the catalog is a
 * few hundred rows; the table filters and sorts on the client). Newest edits
 * are not tracked, so rows come back by category then name.
 */
export const listProducts = query({
  args: {},
  returns: v.array(vAdminRow),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const rows = await ctx.db.query("products").collect();
    const out = await Promise.all(
      rows.map(async (p) => ({
        _id: p._id,
        slug: p.slug,
        category: p.category,
        brand: p.brand,
        model: p.model,
        name: p.name,
        tier: p.tier,
        releaseYear: p.releaseYear,
        msrp: p.msrp,
        bestPrice: p.bestPrice,
        priceCount: p.prices.length,
        priceCheckedAt: p.priceCheckedAt,
        imageUrl: await productImageUrl(ctx, p),
        hidden: p.hidden,
      })),
    );
    return out.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  },
});

/** Raw source imageUrl for editing, plus the served preview URL and every price. */
export const getProduct = query({
  args: { id: v.id("products") },
  returns: v.union(
    v.null(),
    v.object({
      _id: v.id("products"),
      ...productFields,
      hidden: v.boolean(),
      bestPrice: v.union(v.number(), v.null()),
      /** True when the image pipeline uploaded a copy; it wins over imageUrl on the site. */
      hasUploadedImage: v.boolean(),
      previewImageUrl: v.union(v.string(), v.null()),
    }),
  ),
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx);
    const p = await ctx.db.get("products", id);
    if (p === null) return null;
    return {
      _id: p._id,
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
      specs: p.specs,
      ...(p.finishes ? { finishes: p.finishes } : {}),
      hidden: p.hidden,
      bestPrice: p.bestPrice,
      hasUploadedImage: p.imageStorageId !== undefined,
      previewImageUrl: await productImageUrl(ctx, p),
    };
  },
});

/** Whether a slug is free (or belongs to `exceptId`), for the editor's live check. */
export const slugAvailable = query({
  args: { slug: v.string(), exceptId: v.optional(v.id("products")) },
  returns: v.boolean(),
  handler: async (ctx, { slug, exceptId }) => {
    await requireAdmin(ctx);
    const row = await ctx.db
      .query("products")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .first();
    return row === null || row._id === exceptId;
  },
});

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

const vSaveResult = v.union(
  v.object({
    ok: v.literal(true),
    id: v.id("products"),
    slug: v.string(),
    /** The slug before this save when it changed (revalidate both pages). */
    previousSlug: v.union(v.string(), v.null()),
  }),
  v.object({ ok: v.literal(false), issues: v.array(vIssue) }),
);

/**
 * Create (no `id`) or replace (with `id`) a product. The whole row is sent
 * and validated; bestPrice and searchText are recomputed. `hidden` is kept on
 * edits (use setHidden) and set from the arg on create. Changing imageUrl
 * drops an uploaded image copy so the new URL shows on the site.
 */
export const saveProduct = mutation({
  args: {
    id: v.optional(v.id("products")),
    product: v.object(productFields),
    hidden: v.optional(v.boolean()),
  },
  returns: vSaveResult,
  handler: async (ctx, { id, product, hidden }) => {
    await requireAdmin(ctx);
    const parsed = catalogProductSchema.safeParse(product);
    if (!parsed.success) return { ok: false as const, issues: issuesOf(parsed.error) };
    const row = rowOf(parsed.data);

    let existing: Doc<"products"> | null = null;
    if (id !== undefined) {
      existing = await ctx.db.get("products", id);
      if (existing === null) {
        return { ok: false as const, issues: [{ path: "", message: "This product was deleted. Reload the catalog." }] };
      }
      if (existing.category !== row.category) {
        return { ok: false as const, issues: [{ path: "category", message: "The category can't change. Create a new product instead." }] };
      }
    }

    const clash = await ctx.db
      .query("products")
      .withIndex("by_slug", (q) => q.eq("slug", row.slug))
      .first();
    if (clash !== null && clash._id !== id) {
      return { ok: false as const, issues: [{ path: "slug", message: `${clash.name} already uses this slug.` }] };
    }

    if (existing === null) {
      const newId = await ctx.db.insert("products", { ...row, hidden: hidden ?? false });
      return { ok: true as const, id: newId, slug: row.slug, previousSlug: null };
    }

    const patch: Partial<Doc<"products">> = { ...row };
    if (existing.imageStorageId !== undefined && existing.imageUrl !== row.imageUrl) {
      await ctx.storage.delete(existing.imageStorageId);
      patch.imageStorageId = undefined;
      patch.imageSource = undefined;
    }
    if (hidden !== undefined) patch.hidden = hidden;
    await ctx.db.patch("products", existing._id, patch);
    if (existing.finishes !== undefined) await pruneFinishImages(ctx, existing._id, row.finishes);
    return {
      ok: true as const,
      id: existing._id,
      slug: row.slug,
      previousSlug: existing.slug === row.slug ? null : existing.slug,
    };
  },
});

/**
 * Hide a product from browse, search and product pages (builds that hold it
 * keep it, flagged), or bring it back.
 */
export const setHidden = mutation({
  args: { id: v.id("products"), hidden: v.boolean() },
  returns: v.object({ slug: v.string() }),
  handler: async (ctx, { id, hidden }) => {
    await requireAdmin(ctx);
    const p = await ctx.db.get("products", id);
    if (p === null) throw new ConvexError({ code: "NOT_FOUND", message: "Product not found." });
    if (p.hidden !== hidden) await ctx.db.patch("products", id, { hidden });
    return { slug: p.slug };
  },
});
