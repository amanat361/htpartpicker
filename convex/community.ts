/**
 * Community builds: publishing, the /builds gallery, votes and comments.
 *
 * Publishing turns a build "public": it gets a title, a description and up to
 * 6 photos, shows in the gallery and opens votes and comments on
 * /b/<shareId>. Publishing, voting and commenting need a real account (not the
 * silent anonymous session); reads are open to everyone.
 *
 * Counters live in `buildStats` (one row per build, see convex/schema.ts),
 * which also mirrors `visibility` and `publishedAt` so the gallery reads from
 * its indexes alone. Every write here keeps the mirror in step.
 *
 * Staff picks are builds owned by the system user "HT Part Picker", created
 * by `seedStaffBuilds` (scripts/seed-staff-builds.ts). A user counts as staff
 * only when it has that display name, is not anonymous and has no sign-in
 * account, so nobody can claim the badge by renaming themselves.
 */
import { paginationOptsValidator } from "convex/server";
import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { isValidLayout } from "../lib/catalog/layout";
import { lineCost } from "../lib/build/cost";
import { SLOTS, productFitsSlot, type Category } from "../lib/catalog/types";
import { randomId, requireViewer, viewerId } from "./lib/session";
import { claimPhoto, deletePhoto } from "./uploads";
import { vCategory, vRoom, vSlot } from "./schema";
import { chosenImageUrl } from "./lib/productImage";

export const STAFF_NAME = "HT Part Picker";
export const MAX_PHOTOS = 6;
export const MAX_TITLE = 80;
export const MIN_TITLE = 3;
export const MAX_DESCRIPTION = 2000;
export const MAX_COMMENT = 2000;
/**
 * Accounts younger than this can't vote. Sign-up doesn't verify email yet
 * (convex/auth.ts), so this keeps freshly made throwaway accounts from
 * stacking votes on "Top" and staff picks.
 */
export const VOTE_MIN_ACCOUNT_AGE_MS = 24 * 60 * 60 * 1000;
/** Minimum gap between two comments from one person. */
const COMMENT_COOLDOWN_MS = 5_000;
const SOUNDBAR_LAYOUT = "soundbar";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function fail(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

/** The signed-in user when it is a real account; throws ACCOUNT_REQUIRED for anonymous sessions. */
async function requireAccount(ctx: QueryCtx | MutationCtx): Promise<Doc<"users">> {
  const user = await requireViewer(ctx);
  if (user.isAnonymous === true) {
    fail("ACCOUNT_REQUIRED", "Sign in to an account to do that.");
  }
  return user;
}

type ViewerKind = "signed-out" | "anonymous" | "account";

async function viewerOf(ctx: QueryCtx): Promise<{ user: Doc<"users"> | null; kind: ViewerKind }> {
  const id = await viewerId(ctx);
  const user = id === null ? null : await ctx.db.get("users", id);
  if (user === null) return { user: null, kind: "signed-out" };
  if (user.isAnonymous === true || user.mergedInto !== undefined) return { user, kind: "anonymous" };
  return { user, kind: "account" };
}

async function statsOf(ctx: QueryCtx, buildId: Id<"builds">) {
  return await ctx.db
    .query("buildStats")
    .withIndex("by_build", (q) => q.eq("buildId", buildId))
    .unique();
}

/** The build's stats row, created when missing (builds made before buildStats existed). */
async function ensureStats(ctx: MutationCtx, build: Doc<"builds">) {
  const stats = await statsOf(ctx, build._id);
  if (stats !== null) return stats;
  const id = await ctx.db.insert("buildStats", {
    buildId: build._id,
    voteCount: 0,
    commentCount: 0,
    visibility: build.visibility,
    publishedAt: build.publishedAt,
  });
  return (await ctx.db.get("buildStats", id))!;
}

async function publicBuild(ctx: MutationCtx, buildId: Id<"builds">): Promise<Doc<"builds">> {
  const build = await ctx.db.get("builds", buildId);
  if (build === null || build.visibility !== "public") fail("NOT_FOUND", "This build isn't published.");
  return build;
}

const vAuthor = v.object({ name: v.string(), isStaff: v.boolean(), avatarUrl: v.union(v.string(), v.null()) });
type Author = { name: string; isStaff: boolean; avatarUrl: string | null };

/** Display name, staff flag and photo for a user, memoized per query. */
function authorLookup(ctx: QueryCtx) {
  const cache = new Map<Id<"users">, Promise<Author>>();
  return (userId: Id<"users">): Promise<Author> => {
    let hit = cache.get(userId);
    if (hit === undefined) {
      hit = (async () => {
        const user = await ctx.db.get("users", userId);
        const name = user?.displayName?.trim() || "Member";
        // Real accounts have an email and can't take the reserved name; the seeded staff user has neither.
        const isStaff =
          user !== null && user.isAnonymous !== true && user.displayName === STAFF_NAME && user.email === undefined;
        const avatarUrl = user?.avatarStorageId ? await ctx.storage.getUrl(user.avatarStorageId) : null;
        return { name, isStaff, avatarUrl };
      })();
      cache.set(userId, hit);
    }
    return hit;
  };
}

// ---------------------------------------------------------------------------
// Gallery
// ---------------------------------------------------------------------------

const vSort = v.union(v.literal("top"), v.literal("new"));
const vDisplayType = v.union(v.literal("tv"), v.literal("projector"));

const vPreviewImage = v.object({
  imageUrl: v.union(v.string(), v.null()),
  category: vCategory,
  name: v.string(),
  /** So a part without a photo can still be drawn (product art) instead of a bare icon. */
  specs: v.any(),
});

const vCard = v.object({
  buildId: v.id("builds"),
  shareId: v.string(),
  title: v.string(),
  layout: v.string(),
  /** Sum of priced parts at today's prices. */
  total: v.number(),
  /** Parts without a price (the total leaves them out). */
  unpriced: v.number(),
  partCount: v.number(),
  displayType: v.union(vDisplayType, v.null()),
  /** Size in inches: TV size, or the screen's diagonal for a projector. */
  displaySizeIn: v.union(v.number(), v.null()),
  voteCount: v.number(),
  commentCount: v.number(),
  author: vAuthor,
  publishedAt: v.number(),
  /** First photo, or null. */
  coverUrl: v.union(v.string(), v.null()),
  photoCount: v.number(),
  /** Up to 4 part images for a composed cover when there is no photo: display, fronts, center or soundbar, sub. */
  preview: v.array(vPreviewImage),
});

type Card = typeof vCard.type;

const PREVIEW_SLOTS = ["display", "front", "soundbar", "center", "subwoofer", "receiver"] as const;

async function cardOf(
  ctx: QueryCtx,
  build: Doc<"builds">,
  stats: Doc<"buildStats">,
  author: Author,
): Promise<Card> {
  const ids = [...new Set(build.items.map((i) => i.productId))];
  const docs = await Promise.all(ids.map((id) => ctx.db.get("products", id)));
  const byId = new Map<Id<"products">, Doc<"products">>();
  for (const p of docs) if (p !== null) byId.set(p._id, p);

  let total = 0;
  let unpriced = 0;
  let partCount = 0;
  for (const item of build.items) {
    const p = byId.get(item.productId);
    if (p === undefined) continue;
    partCount++;
    const cost = lineCost({ slot: item.slot, qty: item.qty, product: { ...p, _id: p._id } });
    if (cost === null) unpriced++;
    else total += cost;
  }

  const itemIn = (slot: (typeof PREVIEW_SLOTS)[number]) =>
    build.items.find((i) => i.slot === slot && byId.has(i.productId));
  const productIn = (slot: (typeof PREVIEW_SLOTS)[number]) => {
    const item = itemIn(slot);
    return item ? byId.get(item.productId)! : undefined;
  };
  const display = productIn("display");
  const screen = build.items.find((i) => i.slot === "screen" && byId.has(i.productId));
  const screenSize = screen ? (byId.get(screen.productId)!.specs as { diagonalIn?: unknown }).diagonalIn : null;
  const tvSize = display?.category === "tv" ? (display.specs as { sizeIn?: unknown }).sizeIn : null;
  const size = display?.category === "tv" ? tvSize : screenSize;

  const preview: Card["preview"] = [];
  for (const slot of PREVIEW_SLOTS) {
    if (preview.length >= 4) break;
    const p = productIn(slot);
    if (p === undefined) continue;
    preview.push({ imageUrl: await chosenImageUrl(ctx, p, itemIn(slot)?.finish), category: p.category as Category, name: p.name, specs: p.specs });
  }
  // The first part is the big tile: lead with one that has a photo when the display has none.
  const photoAt = preview.findIndex((x) => x.imageUrl !== null);
  if (photoAt > 0 && preview[0].imageUrl === null) preview.unshift(...preview.splice(photoAt, 1));

  const coverId = build.photoIds[0];
  const coverUrl = coverId === undefined ? null : await ctx.storage.getUrl(coverId);

  return {
    buildId: build._id,
    shareId: build.shareId,
    title: build.title ?? build.name,
    layout: build.layout,
    total,
    unpriced,
    partCount,
    displayType: display?.category === "tv" ? "tv" : display?.category === "projector" ? "projector" : null,
    displaySizeIn: typeof size === "number" ? size : null,
    voteCount: stats.voteCount,
    commentCount: stats.commentCount,
    author,
    publishedAt: stats.publishedAt ?? build.publishedAt ?? build._creationTime,
    coverUrl,
    photoCount: build.photoIds.length,
    preview,
  };
}

/**
 * Published builds, paginated (use with `usePaginatedQuery`). Sorted by votes
 * ("top") or publish date ("new") through the buildStats indexes. Filters
 * (layout, display type, budget) are applied to each page after the index
 * read, so a filtered page can come back short or empty while more remain:
 * keep calling `loadMore` until the status is "Exhausted".
 */
export const listPublic = query({
  args: {
    paginationOpts: paginationOptsValidator,
    sort: vSort,
    layout: v.optional(v.string()),
    displayType: v.optional(vDisplayType),
    /** Inclusive budget bounds on the build total, in dollars. */
    minTotal: v.optional(v.number()),
    maxTotal: v.optional(v.number()),
  },
  returns: v.object({
    page: v.array(vCard),
    isDone: v.boolean(),
    continueCursor: v.string(),
    splitCursor: v.optional(v.union(v.string(), v.null())),
    pageStatus: v.optional(
      v.union(v.literal("SplitRecommended"), v.literal("SplitRequired"), v.null()),
    ),
  }),
  handler: async (ctx, args) => {
    const base =
      args.sort === "top"
        ? ctx.db
            .query("buildStats")
            .withIndex("by_visibility_votes", (q) => q.eq("visibility", "public"))
        : ctx.db
            .query("buildStats")
            .withIndex("by_visibility_published", (q) => q.eq("visibility", "public"));
    const result = await base.order("desc").paginate(args.paginationOpts);
    const author = authorLookup(ctx);
    const page: Card[] = [];
    for (const stats of result.page) {
      const build = await ctx.db.get("builds", stats.buildId);
      if (build === null || build.visibility !== "public") continue;
      if (args.layout !== undefined && build.layout !== args.layout) continue;
      const card = await cardOf(ctx, build, stats, await author(build.ownerId));
      if (args.displayType !== undefined && card.displayType !== args.displayType) continue;
      if (args.minTotal !== undefined && card.total < args.minTotal) continue;
      if (args.maxTotal !== undefined && card.total > args.maxTotal) continue;
      page.push(card);
    }
    return { ...result, page };
  },
});

// ---------------------------------------------------------------------------
// Published build page
// ---------------------------------------------------------------------------

const vViewerKind = v.union(v.literal("signed-out"), v.literal("anonymous"), v.literal("account"));

/**
 * The community layer of /b/<shareId>: null unless the build is public. The
 * parts themselves come from `buildView.shared`.
 */
export const getPublic = query({
  args: { shareId: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      buildId: v.id("builds"),
      title: v.string(),
      description: v.union(v.string(), v.null()),
      /** Photo URLs in order. Storage ids stay private to the owner. */
      photos: v.array(v.object({ key: v.string(), url: v.string() })),
      author: vAuthor,
      isOwner: v.boolean(),
      publishedAt: v.number(),
      voteCount: v.number(),
      commentCount: v.number(),
      viewerVoted: v.boolean(),
      viewer: vViewerKind,
      /** When the viewer's account is old enough to cast a vote (ms); null when not an account. */
      viewerCanVoteAt: v.union(v.number(), v.null()),
    }),
  ),
  handler: async (ctx, { shareId }) => {
    const build = await ctx.db
      .query("builds")
      .withIndex("by_shareId", (q) => q.eq("shareId", shareId))
      .unique();
    if (build === null || build.visibility !== "public") return null;
    const { user, kind } = await viewerOf(ctx);
    const stats = await statsOf(ctx, build._id);
    const vote =
      user === null
        ? null
        : await ctx.db
            .query("votes")
            .withIndex("by_build_user", (q) => q.eq("buildId", build._id).eq("userId", user._id))
            .unique();
    const photos = [];
    for (const [i, id] of build.photoIds.entries()) {
      const url = await ctx.storage.getUrl(id);
      if (url !== null) photos.push({ key: `${i}-${url.slice(-12)}`, url });
    }
    return {
      buildId: build._id,
      title: build.title ?? build.name,
      description: build.description ?? null,
      photos,
      author: await authorLookup(ctx)(build.ownerId),
      isOwner: user !== null && build.ownerId === user._id,
      publishedAt: stats?.publishedAt ?? build.publishedAt ?? build._creationTime,
      voteCount: stats?.voteCount ?? 0,
      commentCount: stats?.commentCount ?? 0,
      viewerVoted: vote !== null,
      viewer: kind,
      viewerCanVoteAt: kind === "account" && user !== null ? user._creationTime + VOTE_MIN_ACCOUNT_AGE_MS : null,
    };
  },
});

const vComment = v.object({
  _id: v.id("comments"),
  body: v.string(),
  createdAt: v.number(),
  author: vAuthor,
  /** Written by the build's owner. */
  isBuilder: v.boolean(),
  /** The viewer wrote it (can delete). */
  isMine: v.boolean(),
});

/** Comments on a published build, newest first (use with `usePaginatedQuery`). */
export const listComments = query({
  args: { buildId: v.id("builds"), paginationOpts: paginationOptsValidator },
  returns: v.object({
    page: v.array(vComment),
    isDone: v.boolean(),
    continueCursor: v.string(),
    splitCursor: v.optional(v.union(v.string(), v.null())),
    pageStatus: v.optional(
      v.union(v.literal("SplitRecommended"), v.literal("SplitRequired"), v.null()),
    ),
  }),
  handler: async (ctx, { buildId, paginationOpts }) => {
    const build = await ctx.db.get("builds", buildId);
    if (build === null || build.visibility !== "public") {
      return { page: [], isDone: true, continueCursor: "" };
    }
    const me = await viewerId(ctx);
    const result = await ctx.db
      .query("comments")
      .withIndex("by_build", (q) => q.eq("buildId", buildId))
      .order("desc")
      .paginate(paginationOpts);
    const author = authorLookup(ctx);
    const page = await Promise.all(
      result.page.map(async (c) => ({
        _id: c._id,
        body: c.body,
        createdAt: c.createdAt,
        author: await author(c.userId),
        isBuilder: c.userId === build.ownerId,
        isMine: me !== null && c.userId === me,
      })),
    );
    return { ...result, page };
  },
});

// ---------------------------------------------------------------------------
// Publish flow (owner)
// ---------------------------------------------------------------------------

/**
 * What the publish dialog needs for one of the viewer's builds: current
 * title, description and photos (with storage ids, owner only), whether it is
 * published, and whether the viewer can publish (real account).
 */
export const publishState = query({
  args: { buildId: v.id("builds") },
  returns: v.union(
    v.null(),
    v.object({
      name: v.string(),
      title: v.union(v.string(), v.null()),
      description: v.union(v.string(), v.null()),
      photos: v.array(v.object({ id: v.id("_storage"), url: v.union(v.string(), v.null()) })),
      published: v.boolean(),
      publishedAt: v.union(v.number(), v.null()),
      partCount: v.number(),
      viewer: vViewerKind,
    }),
  ),
  handler: async (ctx, { buildId }) => {
    const { user, kind } = await viewerOf(ctx);
    const build = await ctx.db.get("builds", buildId);
    if (build === null || user === null || build.ownerId !== user._id) return null;
    const photos = await Promise.all(
      build.photoIds.map(async (id) => ({ id, url: await ctx.storage.getUrl(id) })),
    );
    return {
      name: build.name,
      title: build.title ?? null,
      description: build.description ?? null,
      photos,
      published: build.visibility === "public",
      publishedAt: build.publishedAt ?? null,
      partCount: build.items.length,
      viewer: kind,
    };
  },
});

function cleanTitle(title: string): string {
  const t = title.trim().replace(/\s+/g, " ");
  if (t.length < MIN_TITLE) fail("INVALID", "Give the build a title.");
  if (t.length > MAX_TITLE) fail("INVALID", `Keep the title under ${MAX_TITLE} characters.`);
  return t;
}

function cleanDescription(text: string): string | undefined {
  const d = text.trim().replace(/\n{3,}/g, "\n\n");
  if (d.length > MAX_DESCRIPTION) fail("INVALID", `Keep the description under ${MAX_DESCRIPTION.toLocaleString("en-US")} characters.`);
  return d.length > 0 ? d : undefined;
}

/**
 * Publish a build (or save edits to a published one): title, description and
 * photos, in display order. Photos dropped from the list are deleted from
 * storage. Keeps the first publish date on edits.
 */
export const publish = mutation({
  args: {
    buildId: v.id("builds"),
    title: v.string(),
    description: v.string(),
    photoIds: v.array(v.id("_storage")),
  },
  returns: v.object({ shareId: v.string() }),
  handler: async (ctx, args) => {
    const user = await requireAccount(ctx);
    const build = await ctx.db.get("builds", args.buildId);
    if (build === null) fail("NOT_FOUND", "Build not found.");
    if (build.ownerId !== user._id) fail("FORBIDDEN", "This build belongs to someone else.");
    if (build.items.length === 0) fail("INVALID", "Add parts before you publish.");

    const title = cleanTitle(args.title);
    const description = cleanDescription(args.description);
    const photoIds = [...new Set(args.photoIds)];
    if (photoIds.length > MAX_PHOTOS) fail("INVALID", `Add up to ${MAX_PHOTOS} photos.`);
    // New photos must be the caller's own uploads, not used by another build
    // (see convex/uploads.ts); photos dropped from the list are deleted.
    const kept = new Set(build.photoIds);
    for (const id of photoIds) {
      if (!kept.has(id)) await claimPhoto(ctx, user._id, build._id, id);
    }
    const keep = new Set(photoIds);
    for (const old of build.photoIds) {
      if (!keep.has(old)) await deletePhoto(ctx, old);
    }

    const publishedAt = build.visibility === "public" && build.publishedAt !== undefined ? build.publishedAt : Date.now();
    await ctx.db.patch("builds", build._id, {
      title,
      description,
      photoIds,
      visibility: "public",
      publishedAt,
      updatedAt: Date.now(),
    });
    const stats = await ensureStats(ctx, build);
    await ctx.db.patch("buildStats", stats._id, { visibility: "public", publishedAt });
    return { shareId: build.shareId };
  },
});

/**
 * Take a build out of the gallery. It goes back to unlisted (the share link
 * keeps working); title, description, photos, votes and comments are kept
 * for a later republish.
 */
export const unpublish = mutation({
  args: { buildId: v.id("builds") },
  returns: v.null(),
  handler: async (ctx, { buildId }) => {
    const user = await requireViewer(ctx);
    const build = await ctx.db.get("builds", buildId);
    if (build === null) fail("NOT_FOUND", "Build not found.");
    if (build.ownerId !== user._id && user.role !== "admin") {
      fail("FORBIDDEN", "This build belongs to someone else.");
    }
    if (build.visibility !== "public") return null;
    await ctx.db.patch("builds", build._id, { visibility: "unlisted", publishedAt: undefined, updatedAt: Date.now() });
    const stats = await ensureStats(ctx, build);
    await ctx.db.patch("buildStats", stats._id, { visibility: "unlisted", publishedAt: undefined });
    return null;
  },
});

// ---------------------------------------------------------------------------
// Votes and comments
// ---------------------------------------------------------------------------

/** Upvote a published build, or take the vote back. One vote per account; not on your own build. */
export const toggleVote = mutation({
  args: { buildId: v.id("builds") },
  returns: v.object({ voted: v.boolean(), voteCount: v.number() }),
  handler: async (ctx, { buildId }) => {
    const user = await requireAccount(ctx);
    const build = await publicBuild(ctx, buildId);
    if (build.ownerId === user._id) fail("INVALID", "You can't vote for your own build.");
    const stats = await ensureStats(ctx, build);
    const existing = await ctx.db
      .query("votes")
      .withIndex("by_build_user", (q) => q.eq("buildId", buildId).eq("userId", user._id))
      .unique();
    // Taking a vote back is always allowed; casting one needs a day-old account.
    if (existing === null && Date.now() - user._creationTime < VOTE_MIN_ACCOUNT_AGE_MS) {
      fail("ACCOUNT_TOO_NEW", "New accounts can vote 24 hours after sign-up.");
    }
    if (existing !== null) {
      await ctx.db.delete("votes", existing._id);
      const voteCount = Math.max(0, stats.voteCount - 1);
      await ctx.db.patch("buildStats", stats._id, { voteCount });
      return { voted: false, voteCount };
    }
    await ctx.db.insert("votes", { buildId, userId: user._id });
    const voteCount = stats.voteCount + 1;
    await ctx.db.patch("buildStats", stats._id, { voteCount });
    return { voted: true, voteCount };
  },
});

export const addComment = mutation({
  args: { buildId: v.id("builds"), body: v.string() },
  returns: v.id("comments"),
  handler: async (ctx, { buildId, body }) => {
    const user = await requireAccount(ctx);
    const build = await publicBuild(ctx, buildId);
    const text = body.trim().replace(/\n{3,}/g, "\n\n");
    if (text.length === 0) fail("INVALID", "Write something first.");
    if (text.length > MAX_COMMENT) fail("INVALID", `Keep comments under ${MAX_COMMENT.toLocaleString("en-US")} characters.`);
    const last = await ctx.db
      .query("comments")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .order("desc")
      .first();
    const now = Date.now();
    if (last !== null && now - last.createdAt < COMMENT_COOLDOWN_MS) {
      fail("RATE_LIMITED", "You're commenting fast. Wait a few seconds and try again.");
    }
    const id = await ctx.db.insert("comments", { buildId, userId: user._id, body: text, createdAt: now });
    const stats = await ensureStats(ctx, build);
    await ctx.db.patch("buildStats", stats._id, { commentCount: stats.commentCount + 1 });
    return id;
  },
});

/** Delete your own comment (admins can delete any). */
export const deleteComment = mutation({
  args: { commentId: v.id("comments") },
  returns: v.null(),
  handler: async (ctx, { commentId }) => {
    const user = await requireViewer(ctx);
    const comment = await ctx.db.get("comments", commentId);
    if (comment === null) return null;
    if (comment.userId !== user._id && user.role !== "admin") {
      fail("FORBIDDEN", "You can only delete your own comments.");
    }
    await ctx.db.delete("comments", commentId);
    const stats = await statsOf(ctx, comment.buildId);
    if (stats !== null) {
      await ctx.db.patch("buildStats", stats._id, { commentCount: Math.max(0, stats.commentCount - 1) });
    }
    return null;
  },
});

// ---------------------------------------------------------------------------
// Staff picks seed (scripts/seed-staff-builds.ts)
// ---------------------------------------------------------------------------

async function staffUser(ctx: MutationCtx): Promise<Id<"users">> {
  // The staff user is made by the first seed, so it sits near the start of
  // the table: an ascending scan finds it quickly.
  for await (const u of ctx.db.query("users")) {
    if (u.displayName === STAFF_NAME && u.isAnonymous === false && u.email === undefined) return u._id;
  }
  return await ctx.db.insert("users", { isAnonymous: false, displayName: STAFF_NAME });
}

/**
 * Upsert the staff picks by title. Validated against the compat engine by the
 * script before it calls this; here each slug must resolve and fit its slot.
 * No votes or comments are created.
 */
export const seedStaffBuilds = internalMutation({
  args: {
    builds: v.array(
      v.object({
        title: v.string(),
        layout: v.string(),
        description: v.string(),
        room: v.optional(vRoom),
        items: v.array(v.object({ slot: vSlot, slug: v.string(), qty: v.number() })),
      }),
    ),
  },
  returns: v.object({ staffUserId: v.id("users"), created: v.number(), updated: v.number() }),
  handler: async (ctx, { builds }) => {
    const ownerId = await staffUser(ctx);
    const mine = await ctx.db
      .query("builds")
      .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
      .collect();
    let created = 0;
    let updated = 0;
    const now = Date.now();
    for (const [index, b] of builds.entries()) {
      if (b.layout !== SOUNDBAR_LAYOUT && !isValidLayout(b.layout)) throw new Error(`${b.title}: bad layout ${b.layout}`);
      const items = [];
      for (const item of b.items) {
        const p = await ctx.db
          .query("products")
          .withIndex("by_slug", (q) => q.eq("slug", item.slug))
          .unique();
        if (p === null) throw new Error(`${b.title}: unknown product ${item.slug}`);
        const role = (p.specs as { role?: unknown }).role;
        if (!productFitsSlot(item.slot, { category: p.category, speakerRole: typeof role === "string" ? role : null })) {
          throw new Error(`${b.title}: ${item.slug} doesn't fit ${item.slot}`);
        }
        if (!Number.isInteger(item.qty) || item.qty < 1 || item.qty > SLOTS[item.slot].maxQty) {
          throw new Error(`${b.title}: bad qty for ${item.slug}`);
        }
        items.push({ slot: item.slot, productId: p._id, qty: item.qty });
      }
      const title = cleanTitle(b.title);
      const fields = {
        name: title,
        title,
        description: cleanDescription(b.description),
        layout: b.layout,
        items,
        room: b.room,
        visibility: "public" as const,
        updatedAt: now,
      };
      const existing = mine.find((m) => m.title === title);
      if (existing !== undefined) {
        const publishedAt = existing.publishedAt ?? now - index * 60_000;
        await ctx.db.patch("builds", existing._id, { ...fields, publishedAt });
        const stats = await ensureStats(ctx, existing);
        await ctx.db.patch("buildStats", stats._id, { visibility: "public", publishedAt });
        updated++;
      } else {
        // Seed order is the "new" order: the first build reads as the newest.
        const publishedAt = now - index * 60_000;
        let shareId = randomId(8);
        while (
          (await ctx.db
            .query("builds")
            .withIndex("by_shareId", (q) => q.eq("shareId", shareId))
            .first()) !== null
        ) {
          shareId = randomId(8);
        }
        const id = await ctx.db.insert("builds", { ...fields, ownerId, shareId, photoIds: [], publishedAt });
        await ctx.db.insert("buildStats", { buildId: id, voteCount: 0, commentCount: 0, visibility: "public", publishedAt });
        created++;
      }
    }
    return { staffUserId: ownerId, created, updated };
  },
});
