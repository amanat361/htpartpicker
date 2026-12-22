/**
 * Builds: a named list of products by slot, owned by a user (anonymous or
 * not). Every write checks ownership.
 *
 * Visibility:
 * - "unlisted" (default): anyone with the share link (/b/<shareId>) can view
 *   and clone it; not listed in community builds.
 * - "private": only the owner can view it, even with the link.
 * - "public": listed in community builds (set by publishing, phase 4).
 */
import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { DEFAULT_LAYOUT, isValidLayout, neededSlotQty, parseLayout, type HeightLine } from "../lib/catalog/layout";
import { findFinish } from "../lib/catalog/finish";
import { SLOTS, productFitsSlot, unitsToBuy, type Slot } from "../lib/catalog/types";
import { toBuildProduct, vLeanProduct } from "./products";
import { randomId, requireViewerId, viewerId } from "./lib/session";
import { deletePhoto } from "./uploads";
import { vBuild, vBuildItem, vRoom, vSlot, vVisibility } from "./schema";

const SHARE_ID_LENGTH = 8;
const MAX_ITEMS = 40;
const MAX_NAME = 80;
const MAX_NOTES = 4000;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function fail(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

async function newShareId(ctx: MutationCtx): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const id = randomId(SHARE_ID_LENGTH);
    const taken = await ctx.db
      .query("builds")
      .withIndex("by_shareId", (q) => q.eq("shareId", id))
      .first();
    if (taken === null) return id;
  }
  fail("INTERNAL", "Could not allocate a share id");
}

/** Load a build the viewer owns, or throw. */
async function ownBuild(ctx: MutationCtx, id: Id<"builds">): Promise<Doc<"builds">> {
  const userId = await requireViewerId(ctx);
  const build = await ctx.db.get("builds", id);
  if (build === null) fail("NOT_FOUND", "Build not found.");
  if (build.ownerId !== userId) fail("FORBIDDEN", "This build belongs to someone else.");
  return build;
}

function canView(build: Doc<"builds">, userId: Id<"users"> | null): boolean {
  return build.visibility !== "private" || build.ownerId === userId;
}

function cleanName(name: string): string {
  const n = name.trim().replace(/\s+/g, " ");
  if (n.length === 0) fail("INVALID", "Give the build a name.");
  if (n.length > MAX_NAME) fail("INVALID", `Keep the name under ${MAX_NAME} characters.`);
  return n;
}

function checkQty(slot: Slot, qty: number): number {
  const meta = SLOTS[slot];
  if (!Number.isInteger(qty) || qty < 1 || qty > meta.maxQty) {
    fail("INVALID", `${meta.label}: quantity must be 1 to ${meta.maxQty}.`);
  }
  return qty;
}

type SpeakerSlot = "front" | "center" | "surround" | "rear" | "height";

/** The build's lines with their products, for counting up-firing drivers built into the speakers. */
async function heightLines(ctx: MutationCtx, items: Doc<"builds">["items"]): Promise<HeightLine[]> {
  const out: HeightLine[] = [];
  for (const { slot, qty, productId } of items) {
    if (slot !== "front" && slot !== "surround" && slot !== "rear") continue;
    const product = await ctx.db.get("products", productId);
    if (product !== null) out.push({ slot, qty, product });
  }
  return out;
}

/**
 * Speakers the layout needs in a speaker slot (0 = none): heights leave out the ones built into
 * the other speakers.
 */
function layoutQty(slot: Slot, layout: string, lines: readonly HeightLine[]): number {
  const parsed = parseLayout(layout);
  if (parsed === null || !SLOTS[slot].qtyIsSpeakers) return 0;
  return Math.min(neededSlotQty(parsed, lines)[slot as SpeakerSlot], SLOTS[slot].maxQty);
}

/** Default qty for a product added to a slot, given the build's layout and speakers. */
function defaultQty(slot: Slot, layout: string, lines: readonly HeightLine[]): number {
  const q = layoutQty(slot, layout, lines);
  return q > 0 ? q : SLOTS[slot].defaultQty;
}

async function loadFittingProduct(ctx: MutationCtx, slot: Slot, productId: Id<"products">) {
  const product = await ctx.db.get("products", productId);
  if (product === null || product.hidden) fail("NOT_FOUND", "Product not found.");
  const role = (product.specs as { role?: unknown }).role;
  if (!productFitsSlot(slot, { category: product.category, speakerRole: typeof role === "string" ? role : null })) {
    fail("INVALID", `${product.name} doesn't fit ${SLOTS[slot].label}.`);
  }
  return product;
}

/** The finish's catalog name; throws when the product doesn't come in it. */
export function checkFinish(product: Doc<"products">, finish: string): string {
  const found = findFinish(product, finish);
  if (found === undefined) fail("INVALID", `${product.name} doesn't come in that finish.`);
  return found.name;
}

async function touch(ctx: MutationCtx, id: Id<"builds">, patch: Partial<Doc<"builds">>) {
  await ctx.db.patch("builds", id, { ...patch, updatedAt: Date.now() });
}

/** Insert the community counters row for a new build. */
async function insertStats(ctx: MutationCtx, buildId: Id<"builds">, visibility: Doc<"builds">["visibility"]) {
  await ctx.db.insert("buildStats", { buildId, voteCount: 0, commentCount: 0, visibility });
}

/** Mirror a build's visibility/publishedAt onto its buildStats row. */
async function syncStats(
  ctx: MutationCtx,
  buildId: Id<"builds">,
  patch: { visibility: Doc<"builds">["visibility"]; publishedAt?: number },
) {
  const stats = await ctx.db
    .query("buildStats")
    .withIndex("by_build", (q) => q.eq("buildId", buildId))
    .unique();
  if (stats === null) {
    await ctx.db.insert("buildStats", { buildId, voteCount: 0, commentCount: 0, ...patch });
  } else {
    await ctx.db.patch("buildStats", stats._id, patch);
  }
}

/** Sum of best prices, reading products from a preloaded map. */
function totalOf(items: Doc<"builds">["items"], products: Map<Id<"products">, Doc<"products">>): number {
  let total = 0;
  for (const item of items) {
    const p = products.get(item.productId);
    if (p === undefined || p.bestPrice === null) continue;
    const soldAs = (p.specs as { soldAs?: "single" | "pair" }).soldAs;
    const units = SLOTS[item.slot].qtyIsSpeakers ? unitsToBuy(soldAs, item.qty) : item.qty;
    total += p.bestPrice * units;
  }
  return total;
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

const vBuildView = v.object({
  build: vBuild,
  isOwner: v.boolean(),
  /** Lean rows for every product in `build.items` (deduped, missing ones dropped). */
  products: v.array(vLeanProduct),
});

async function viewOf(ctx: QueryCtx, build: Doc<"builds">, userId: Id<"users"> | null) {
  const ids = [...new Set(build.items.map((i) => i.productId))];
  const products = [];
  for (const id of ids) {
    const p = await ctx.db.get("products", id);
    if (p !== null) products.push(await toBuildProduct(ctx, p));
  }
  return { build, isOwner: build.ownerId === userId, products };
}

/** A build by id; null when missing or private to someone else. */
export const get = query({
  args: { id: v.id("builds") },
  returns: v.union(vBuildView, v.null()),
  handler: async (ctx, { id }) => {
    const userId = await viewerId(ctx);
    const build = await ctx.db.get("builds", id);
    if (build === null || !canView(build, userId)) return null;
    return await viewOf(ctx, build, userId);
  },
});

/** A build by its share id (/b/<shareId>); null when missing or private. */
export const getByShareId = query({
  args: { shareId: v.string() },
  returns: v.union(vBuildView, v.null()),
  handler: async (ctx, { shareId }) => {
    const userId = await viewerId(ctx);
    const build = await ctx.db
      .query("builds")
      .withIndex("by_shareId", (q) => q.eq("shareId", shareId))
      .unique();
    if (build === null || !canView(build, userId)) return null;
    return await viewOf(ctx, build, userId);
  },
});

/** The viewer's builds, most recently edited first. Empty when signed out. */
export const listMine = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id("builds"),
      name: v.string(),
      shareId: v.string(),
      layout: v.string(),
      visibility: vVisibility,
      itemCount: v.number(),
      total: v.number(),
      updatedAt: v.number(),
    }),
  ),
  handler: async (ctx) => {
    const userId = await viewerId(ctx);
    if (userId === null) return [];
    const builds = await ctx.db
      .query("builds")
      .withIndex("by_owner", (q) => q.eq("ownerId", userId))
      .order("desc")
      .take(200);
    // Read each distinct product once across all builds: per-item reads
    // (200 builds x 40 items) could pass the per-query read limits.
    const ids = [...new Set(builds.flatMap((b) => b.items.map((i) => i.productId)))];
    const products = new Map<Id<"products">, Doc<"products">>();
    const docs = await Promise.all(ids.map((id) => ctx.db.get("products", id)));
    for (const p of docs) if (p !== null) products.set(p._id, p);
    return builds.map((b) => ({
      _id: b._id,
      name: b.name,
      shareId: b.shareId,
      layout: b.layout,
      visibility: b.visibility,
      itemCount: b.items.length,
      total: totalOf(b.items, products),
      updatedAt: b.updatedAt,
    }));
  },
});

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

const vCreated = v.object({ id: v.id("builds"), shareId: v.string() });

/** Create an empty build for the viewer (sign in anonymously first). */
export const create = mutation({
  args: { name: v.optional(v.string()), layout: v.optional(v.string()) },
  returns: vCreated,
  handler: async (ctx, args) => {
    const ownerId = await requireViewerId(ctx);
    const layout = args.layout ?? DEFAULT_LAYOUT;
    if (!isValidLayout(layout)) fail("INVALID", `Unknown layout ${layout}.`);
    const shareId = await newShareId(ctx);
    const id = await ctx.db.insert("builds", {
      ownerId,
      name: cleanName(args.name ?? `${layout} build`),
      shareId,
      layout,
      items: [],
      visibility: "unlisted",
      photoIds: [],
      updatedAt: Date.now(),
    });
    await insertStats(ctx, id, "unlisted");
    return { id, shareId };
  },
});

export const rename = mutation({
  args: { id: v.id("builds"), name: v.string() },
  returns: v.null(),
  handler: async (ctx, { id, name }) => {
    await ownBuild(ctx, id);
    await touch(ctx, id, { name: cleanName(name) });
    return null;
  },
});

/** Change the speaker layout; resizes speaker quantities that followed the old layout. */
export const setLayout = mutation({
  args: { id: v.id("builds"), layout: v.string() },
  returns: v.null(),
  handler: async (ctx, { id, layout }) => {
    const build = await ownBuild(ctx, id);
    if (!isValidLayout(layout)) fail("INVALID", `Unknown layout ${layout}.`);
    const lines = await heightLines(ctx, build.items);
    const items = build.items.map((item) => {
      if (!SLOTS[item.slot].qtyIsSpeakers) return item;
      const before = layoutQty(item.slot, build.layout, lines);
      const after = layoutQty(item.slot, layout, lines);
      // The new layout doesn't use this slot (5.1.4 -> 5.1): leave the qty
      // alone and let the compat engine flag the mismatch.
      if (after === 0) return item;
      // Only move quantities that followed the old layout. When the old
      // layout didn't use the slot, the qty was chosen by hand: keep it.
      if (before === 0 || item.qty !== before) return item;
      return { ...item, qty: after };
    });
    await touch(ctx, id, { layout, items });
    return null;
  },
});

/**
 * Put a product in a slot. Single slots replace what was there; multi slots
 * (subwoofer, source) append, or bump qty when the product is already there.
 * qty defaults from the slot and layout (fronts 2, heights 2 or 4 less any built into the fronts...).
 * Adding the product a slot already holds keeps its finish unless one is given.
 */
export const addItem = mutation({
  args: {
    id: v.id("builds"),
    slot: vSlot,
    productId: v.id("products"),
    qty: v.optional(v.number()),
    finish: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, { id, slot, productId, qty, finish }) => {
    const build = await ownBuild(ctx, id);
    const product = await loadFittingProduct(ctx, slot, productId);
    const meta = SLOTS[slot];
    let items = build.items;
    const chosen =
      finish !== undefined
        ? checkFinish(product, finish)
        : items.find((i) => i.slot === slot && i.productId === productId)?.finish;
    const withFinish = chosen === undefined ? {} : { finish: chosen };
    const startQty = qty ?? defaultQty(slot, build.layout, slot === "height" ? await heightLines(ctx, items) : []);
    if (meta.multi) {
      const existing = items.find((i) => i.slot === slot && i.productId === productId);
      if (existing) {
        const next = checkQty(slot, existing.qty + (qty ?? 1));
        items = items.map((i) => (i === existing ? { ...i, qty: next, ...withFinish } : i));
      } else {
        items = [...items, { slot, productId, qty: checkQty(slot, startQty), ...withFinish }];
      }
    } else {
      const q = checkQty(slot, startQty);
      const at = items.findIndex((i) => i.slot === slot);
      items =
        at === -1
          ? [...items, { slot, productId, qty: q, ...withFinish }]
          : items.map((i, n) => (n === at ? { slot, productId, qty: q, ...withFinish } : i));
    }
    if (items.length > MAX_ITEMS) fail("INVALID", "That's a lot of parts. Remove some first.");
    await touch(ctx, id, { items });
    return null;
  },
});

export const removeItem = mutation({
  args: { id: v.id("builds"), slot: vSlot, productId: v.id("products") },
  returns: v.null(),
  handler: async (ctx, { id, slot, productId }) => {
    const build = await ownBuild(ctx, id);
    const items = build.items.filter((i) => !(i.slot === slot && i.productId === productId));
    await touch(ctx, id, { items });
    return null;
  },
});

export const setQty = mutation({
  args: { id: v.id("builds"), slot: vSlot, productId: v.id("products"), qty: v.number() },
  returns: v.null(),
  handler: async (ctx, { id, slot, productId, qty }) => {
    const build = await ownBuild(ctx, id);
    const q = checkQty(slot, qty);
    if (!build.items.some((i) => i.slot === slot && i.productId === productId)) {
      fail("NOT_FOUND", "That part isn't in this build.");
    }
    const items = build.items.map((i) =>
      i.slot === slot && i.productId === productId ? { ...i, qty: q } : i,
    );
    await touch(ctx, id, { items });
    return null;
  },
});

/** Choose the finish of a part in the build; null goes back to the default. */
export const setFinish = mutation({
  args: {
    id: v.id("builds"),
    slot: vSlot,
    productId: v.id("products"),
    finish: v.union(v.string(), v.null()),
  },
  returns: v.null(),
  handler: async (ctx, { id, slot, productId, finish }) => {
    const build = await ownBuild(ctx, id);
    if (!build.items.some((i) => i.slot === slot && i.productId === productId)) {
      fail("NOT_FOUND", "That part isn't in this build.");
    }
    const product = await ctx.db.get("products", productId);
    if (product === null) fail("NOT_FOUND", "Product not found.");
    const chosen = finish === null ? undefined : checkFinish(product, finish);
    const items = build.items.map((i) =>
      i.slot === slot && i.productId === productId ? { ...i, finish: chosen } : i,
    );
    await touch(ctx, id, { items });
    return null;
  },
});

/** Swap one product for another in the same slot, keeping its quantity but not its finish. */
export const replaceItem = mutation({
  args: {
    id: v.id("builds"),
    slot: vSlot,
    oldProductId: v.id("products"),
    newProductId: v.id("products"),
  },
  returns: v.null(),
  handler: async (ctx, { id, slot, oldProductId, newProductId }) => {
    const build = await ownBuild(ctx, id);
    await loadFittingProduct(ctx, slot, newProductId);
    if (!build.items.some((i) => i.slot === slot && i.productId === oldProductId)) {
      fail("NOT_FOUND", "That part isn't in this build.");
    }
    const dupe = build.items.find((i) => i.slot === slot && i.productId === newProductId);
    let items = build.items.map((i) =>
      i.slot === slot && i.productId === oldProductId ? { slot, productId: newProductId, qty: i.qty } : i,
    );
    if (dupe) {
      // Multi slot already had the new product: merge quantities.
      const merged = items.filter((i) => i.slot === slot && i.productId === newProductId);
      const qty = Math.min(merged.reduce((n, i) => n + i.qty, 0), SLOTS[slot].maxQty);
      let kept = false;
      items = items.flatMap((i) => {
        if (i.slot !== slot || i.productId !== newProductId) return [i];
        if (kept) return [];
        kept = true;
        return [{ ...i, qty, ...(dupe.finish === undefined ? {} : { finish: dupe.finish }) }];
      });
    }
    await touch(ctx, id, { items });
    return null;
  },
});

/** Save room dimensions from the planner; null clears them. */
export const setRoom = mutation({
  args: { id: v.id("builds"), room: v.union(vRoom, v.null()) },
  returns: v.null(),
  handler: async (ctx, { id, room }) => {
    await ownBuild(ctx, id);
    if (room !== null) {
      const dims = [room.widthFt, room.lengthFt, room.heightFt, room.seatDistanceFt];
      if (dims.some((d) => !(d > 0 && d < 200))) fail("INVALID", "Room dimensions look off.");
      if (!Number.isInteger(room.rows) || room.rows < 1 || room.rows > 10) fail("INVALID", "Rows must be 1 to 10.");
      if (!Number.isInteger(room.seatsPerRow) || room.seatsPerRow < 1 || room.seatsPerRow > 20) {
        fail("INVALID", "Seats per row must be 1 to 20.");
      }
    }
    await touch(ctx, id, { room: room ?? undefined });
    return null;
  },
});

export const setNotes = mutation({
  args: { id: v.id("builds"), notes: v.string() },
  returns: v.null(),
  handler: async (ctx, { id, notes }) => {
    await ownBuild(ctx, id);
    if (notes.length > MAX_NOTES) fail("INVALID", `Keep notes under ${MAX_NOTES} characters.`);
    await touch(ctx, id, { notes: notes.trim().length > 0 ? notes : undefined });
    return null;
  },
});

/** Private or unlisted. Publishing (public) is a separate flow in phase 4. */
export const setVisibility = mutation({
  args: { id: v.id("builds"), visibility: v.union(v.literal("private"), v.literal("unlisted")) },
  returns: v.null(),
  handler: async (ctx, { id, visibility }) => {
    const build = await ownBuild(ctx, id);
    if (build.visibility === "public") fail("INVALID", "Unpublish the build first.");
    await touch(ctx, id, { visibility });
    await syncStats(ctx, id, { visibility, publishedAt: build.publishedAt });
    return null;
  },
});

/** Remove every part (keeps name, layout, room and notes). */
export const clear = mutation({
  args: { id: v.id("builds") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    await ownBuild(ctx, id);
    await touch(ctx, id, { items: [] });
    return null;
  },
});

/**
 * Copy a build into the viewer's own builds. Works on the viewer's builds
 * (duplicate) and on anyone's viewable build (clone).
 */
export const duplicate = mutation({
  args: { id: v.id("builds"), name: v.optional(v.string()) },
  returns: vCreated,
  handler: async (ctx, args) => {
    const ownerId = await requireViewerId(ctx);
    const source = await ctx.db.get("builds", args.id);
    if (source === null || !canView(source, ownerId)) fail("NOT_FOUND", "Build not found.");
    const shareId = await newShareId(ctx);
    const baseName = source.ownerId === ownerId ? `${source.name} (copy)` : source.title ?? source.name;
    const id = await ctx.db.insert("builds", {
      ownerId,
      name: cleanName(args.name ?? baseName.slice(0, MAX_NAME)),
      shareId,
      layout: source.layout,
      items: source.items,
      room: source.room,
      notes: source.ownerId === ownerId ? source.notes : undefined,
      visibility: "unlisted",
      photoIds: [],
      clonedFrom: source._id,
      updatedAt: Date.now(),
    });
    await insertStats(ctx, id, "unlisted");
    return { id, shareId };
  },
});

/** Delete a build with its votes and comments. */
const deleteBuild = mutation({
  args: { id: v.id("builds") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const build = await ownBuild(ctx, id);
    const votes = await ctx.db
      .query("votes")
      .withIndex("by_build_user", (q) => q.eq("buildId", id))
      .collect();
    for (const vote of votes) await ctx.db.delete("votes", vote._id);
    const comments = await ctx.db
      .query("comments")
      .withIndex("by_build", (q) => q.eq("buildId", id))
      .collect();
    for (const c of comments) await ctx.db.delete("comments", c._id);
    const stats = await ctx.db
      .query("buildStats")
      .withIndex("by_build", (q) => q.eq("buildId", id))
      .unique();
    if (stats !== null) await ctx.db.delete("buildStats", stats._id);
    for (const photo of build.photoIds) await deletePhoto(ctx, photo);
    await ctx.db.delete("builds", id);
    return null;
  },
});
export { deleteBuild as delete };

// Re-exported for clients that want the item shape.
export { vBuildItem };
