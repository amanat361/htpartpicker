/**
 * Guided builder backend.
 *
 * - `catalog`: every visible product as a lean row, the recommender's input
 *   (lib/guided runs in the browser; the catalog is a few hundred rows).
 * - `createFromPlan`: turn a chosen plan into a new build for the viewer
 *   (sign in anonymously first), with its layout, room and parts.
 */
import { ConvexError, v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import { isValidLayout } from "../lib/catalog/layout";
import { CATEGORY_KEYS, SLOTS, productFitsSlot, type Slot } from "../lib/catalog/types";
import { toLean, vLeanProduct } from "./products";
import { randomId, requireViewerId } from "./lib/session";
import { SOUNDBAR_LAYOUT } from "./buildView";
import { checkFinish } from "./builds";
import { vBuildItem, vRoom } from "./schema";

const SHARE_ID_LENGTH = 8;
const MAX_ITEMS = 40;
const MAX_NAME = 80;
const MAX_NOTES = 4000;

function fail(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

/** Every visible product, cheapest first within each category. */
export const catalog = query({
  args: {},
  returns: v.array(vLeanProduct),
  handler: async (ctx) => {
    const out = [];
    for (const category of CATEGORY_KEYS) {
      const rows = await ctx.db
        .query("products")
        .withIndex("by_category", (q) => q.eq("category", category))
        .collect();
      for (const p of rows) if (!p.hidden) out.push(await toLean(ctx, p));
    }
    return out;
  },
});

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

function checkRoom(room: { widthFt: number; lengthFt: number; heightFt: number; seatDistanceFt: number; rows: number; seatsPerRow: number }) {
  const feet = [room.widthFt, room.lengthFt, room.heightFt, room.seatDistanceFt];
  if (feet.some((x) => !Number.isFinite(x) || x <= 0 || x > 200)) fail("INVALID", "Room sizes must be between 0 and 200 ft.");
  if (room.seatDistanceFt > room.lengthFt) fail("INVALID", "The seat can't be farther back than the room is long.");
  for (const n of [room.rows, room.seatsPerRow]) {
    if (!Number.isInteger(n) || n < 1 || n > 20) fail("INVALID", "Rows and seats per row must be 1 to 20.");
  }
}

/** Create a build from a guided plan. Returns its id and share id. */
export const createFromPlan = mutation({
  args: {
    name: v.optional(v.string()),
    layout: v.string(),
    room: v.optional(vRoom),
    items: v.array(vBuildItem),
    notes: v.optional(v.string()),
  },
  returns: v.object({ id: v.id("builds"), shareId: v.string() }),
  handler: async (ctx, args) => {
    const ownerId = await requireViewerId(ctx);
    if (args.layout !== SOUNDBAR_LAYOUT && !isValidLayout(args.layout)) fail("INVALID", `Unknown layout ${args.layout}.`);
    if (args.items.length === 0) fail("INVALID", "The plan has no parts.");
    if (args.items.length > MAX_ITEMS) fail("INVALID", `A build holds at most ${MAX_ITEMS} parts.`);
    if (args.room) checkRoom(args.room);

    const name = (args.name ?? "Guided build").trim().replace(/\s+/g, " ");
    if (name.length === 0 || name.length > MAX_NAME) fail("INVALID", `Keep the name between 1 and ${MAX_NAME} characters.`);
    const notes = args.notes?.trim();
    if (notes !== undefined && notes.length > MAX_NOTES) fail("INVALID", `Keep notes under ${MAX_NOTES} characters.`);

    const seen = new Set<string>();
    const filled = new Set<Slot>();
    const items: { slot: Slot; productId: Id<"products">; qty: number; finish?: string }[] = [];
    for (const item of args.items) {
      const meta = SLOTS[item.slot];
      if (!Number.isInteger(item.qty) || item.qty < 1 || item.qty > meta.maxQty) {
        fail("INVALID", `${meta.label}: quantity must be 1 to ${meta.maxQty}.`);
      }
      const key = `${item.slot}:${item.productId}`;
      if (seen.has(key)) fail("INVALID", `${meta.label} lists the same part twice.`);
      if (!meta.multi && filled.has(item.slot)) fail("INVALID", `${meta.label} holds one part.`);
      const product = await ctx.db.get("products", item.productId);
      if (product === null || product.hidden) fail("NOT_FOUND", "A part in this plan is no longer in the catalog.");
      const role = (product.specs as { role?: unknown }).role;
      if (!productFitsSlot(item.slot, { category: product.category, speakerRole: typeof role === "string" ? role : null })) {
        fail("INVALID", `${product.name} doesn't fit ${meta.label}.`);
      }
      seen.add(key);
      filled.add(item.slot);
      items.push({
        slot: item.slot,
        productId: item.productId,
        qty: item.qty,
        ...(item.finish === undefined ? {} : { finish: checkFinish(product, item.finish) }),
      });
    }

    const shareId = await newShareId(ctx);
    const id = await ctx.db.insert("builds", {
      ownerId,
      name,
      shareId,
      layout: args.layout,
      items,
      ...(args.room ? { room: args.room } : {}),
      ...(notes ? { notes } : {}),
      visibility: "unlisted",
      photoIds: [],
      updatedAt: Date.now(),
    });
    await ctx.db.insert("buildStats", { buildId: id, voteCount: 0, commentCount: 0, visibility: "unlisted" });
    return { id, shareId };
  },
});
