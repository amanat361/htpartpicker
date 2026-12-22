/**
 * Build photo uploads.
 *
 * Flow (components/community/publish-dialog.tsx):
 *   1. `generateUploadUrl()` returns `{ uploadId, url }` and writes an
 *      `uploads` row for the caller. At most UPLOADS_PER_HOUR per account.
 *   2. The client POSTs the (resized) image to `url`.
 *   3. `registerUpload({ uploadId, storageId })` ties the stored file to that
 *      row, after checking its type and size. Wrong files are deleted.
 *   4. `community.publish` accepts a new photo only when the caller uploaded
 *      it and no other build uses it (`claimPhoto` below).
 *
 * `cleanupUploads` (daily, convex/crons.ts) deletes files that were never
 * attached to a build after 24 hours: rows from steps 1-3 that never reached
 * step 4, and stored files with no row at all (an upload URL used without
 * step 3). Files stored before TRACKED_SINCE predate this table and are left
 * alone; so are product images.
 */
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, mutation, type MutationCtx } from "./_generated/server";
import { requireViewer } from "./lib/session";

/** Image types a build photo may have. The client always sends WebP or JPEG. */
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"] as const;
/** Largest photo accepted (the client resizes to well under this). */
export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
/** Upload URLs one account can request per rolling hour. */
export const UPLOADS_PER_HOUR = 30;
const HOUR_MS = 60 * 60 * 1000;
/** Unattached uploads older than this are deleted. */
const ORPHAN_AFTER_MS = 24 * HOUR_MS;
/** How far back the daily sweep looks for stored files with no row. */
const SWEEP_WINDOW_MS = 7 * 24 * HOUR_MS;
/** Files stored before uploads were tracked (Dec 15th, 2026 UTC) are never swept. */
const TRACKED_SINCE = Date.UTC(2026, 11, 15);
const BATCH = 100;

function fail(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

export async function requireAccount(ctx: MutationCtx): Promise<Doc<"users">> {
  const user = await requireViewer(ctx);
  if (user.isAnonymous === true) fail("ACCOUNT_REQUIRED", "Sign in to an account to do that.");
  return user;
}

function checkFile(meta: { contentType?: string; size: number }): string | null {
  if (meta.contentType === undefined || !(PHOTO_TYPES as readonly string[]).includes(meta.contentType)) {
    return "Photos must be JPEG, PNG, WebP or AVIF.";
  }
  if (meta.size > MAX_PHOTO_BYTES) return "A photo is too large. Use one under 8 MB.";
  return null;
}

/** A short-lived URL to POST one photo to. Real accounts only, rate limited. */
export const generateUploadUrl = mutation({
  args: {},
  returns: v.object({ uploadId: v.id("uploads"), url: v.string() }),
  handler: async (ctx) => {
    const user = await requireAccount(ctx);
    const now = Date.now();
    const recent = await ctx.db
      .query("uploads")
      .withIndex("by_user", (q) => q.eq("userId", user._id).gt("createdAt", now - HOUR_MS))
      .take(UPLOADS_PER_HOUR);
    if (recent.length >= UPLOADS_PER_HOUR) {
      fail("RATE_LIMITED", `You've added ${UPLOADS_PER_HOUR} photos in the last hour. Try again later.`);
    }
    const uploadId = await ctx.db.insert("uploads", { userId: user._id, createdAt: now });
    return { uploadId, url: await ctx.storage.generateUploadUrl() };
  },
});

/** Tie a stored file to the caller's upload slot. Deletes the file when it isn't a valid photo. */
export const registerUpload = mutation({
  args: { uploadId: v.id("uploads"), storageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, { uploadId, storageId }) => {
    const user = await requireAccount(ctx);
    const row = await ctx.db.get("uploads", uploadId);
    if (row === null || row.userId !== user._id || row.storageId !== undefined) {
      fail("INVALID", "That upload expired. Add the photo again.");
    }
    const meta = await ctx.db.system.get("_storage", storageId);
    if (meta === null) fail("INVALID", "A photo didn't finish uploading. Add it again.");
    const taken = await ctx.db
      .query("uploads")
      .withIndex("by_storage", (q) => q.eq("storageId", storageId))
      .first();
    // A file stored before its slot was handed out, or already claimed, isn't this upload.
    if (taken !== null || meta._creationTime < row.createdAt) {
      fail("INVALID", "That upload expired. Add the photo again.");
    }
    const problem = checkFile(meta);
    if (problem !== null) {
      await ctx.storage.delete(storageId);
      await ctx.db.delete("uploads", uploadId);
      fail("INVALID", problem);
    }
    await ctx.db.patch("uploads", uploadId, { storageId });
    return null;
  },
});

/** Whether a stored file is someone's profile photo. */
async function isAvatar(ctx: MutationCtx, storageId: Id<"_storage">): Promise<boolean> {
  const user = await ctx.db
    .query("users")
    .withIndex("by_avatar", (q) => q.eq("avatarStorageId", storageId))
    .first();
  return user !== null;
}

/**
 * For `community.publish`: attach a new photo to `buildId`. Throws unless the
 * caller uploaded it, it is a valid image and no other build uses it.
 */
export async function claimPhoto(
  ctx: MutationCtx,
  userId: Id<"users">,
  buildId: Id<"builds">,
  storageId: Id<"_storage">,
): Promise<void> {
  const row = await ctx.db
    .query("uploads")
    .withIndex("by_storage", (q) => q.eq("storageId", storageId))
    .first();
  if (
    row === null ||
    row.userId !== userId ||
    (row.buildId !== undefined && row.buildId !== buildId) ||
    (await isAvatar(ctx, storageId))
  ) {
    fail("INVALID", "A photo didn't finish uploading. Add it again.");
  }
  const meta = await ctx.db.system.get("_storage", storageId);
  if (meta === null) fail("INVALID", "A photo didn't finish uploading. Add it again.");
  const problem = checkFile(meta);
  if (problem !== null) fail("INVALID", problem);
  if (row.buildId === undefined) await ctx.db.patch("uploads", row._id, { buildId });
}

/** Delete a build's photo from storage along with its upload row (if it has one). */
export async function deletePhoto(ctx: MutationCtx, storageId: Id<"_storage">): Promise<void> {
  const rows = await ctx.db
    .query("uploads")
    .withIndex("by_storage", (q) => q.eq("storageId", storageId))
    .collect();
  for (const row of rows) await ctx.db.delete("uploads", row._id);
  if ((await ctx.db.system.get("_storage", storageId)) !== null) await ctx.storage.delete(storageId);
}

/**
 * Daily sweep (convex/crons.ts). Phase "rows": upload rows older than 24
 * hours with no build, and their files. Phase "files": files stored in the
 * last week (but over 24 hours ago, and after TRACKED_SINCE) that no upload
 * row, product, finish photo or profile photo points at. Works in batches, rescheduling itself.
 */
export const cleanupUploads = internalMutation({
  args: {
    phase: v.optional(v.union(v.literal("rows"), v.literal("files"))),
    cursor: v.optional(v.union(v.string(), v.null())),
  },
  returns: v.null(),
  handler: async (ctx, { phase = "rows", cursor = null }) => {
    const cutoff = Date.now() - ORPHAN_AFTER_MS;

    if (phase === "rows") {
      const stale = await ctx.db
        .query("uploads")
        .withIndex("by_build", (q) => q.eq("buildId", undefined).lt("createdAt", cutoff))
        .take(BATCH);
      for (const row of stale) {
        // A photo that became someone's profile photo stays; only its row goes.
        if (row.storageId !== undefined && !(await isAvatar(ctx, row.storageId)) && (await ctx.db.system.get("_storage", row.storageId)) !== null) {
          await ctx.storage.delete(row.storageId);
        }
        await ctx.db.delete("uploads", row._id);
      }
      await ctx.scheduler.runAfter(
        0,
        internal.uploads.cleanupUploads,
        stale.length === BATCH ? { phase: "rows" } : { phase: "files", cursor: null },
      );
      return null;
    }

    const from = Math.max(TRACKED_SINCE, Date.now() - SWEEP_WINDOW_MS);
    if (from >= cutoff) return null;
    const page = await ctx.db.system
      .query("_storage")
      .withIndex("by_creation_time", (q) => q.gt("_creationTime", from).lt("_creationTime", cutoff))
      .paginate({ numItems: BATCH, cursor });
    for (const file of page.page) {
      const row = await ctx.db
        .query("uploads")
        .withIndex("by_storage", (q) => q.eq("storageId", file._id))
        .first();
      if (row !== null) continue;
      const product = await ctx.db
        .query("products")
        .withIndex("by_imageStorage", (q) => q.eq("imageStorageId", file._id))
        .first();
      if (product !== null) continue;
      const finish = await ctx.db
        .query("finishImages")
        .withIndex("by_storage", (q) => q.eq("storageId", file._id))
        .first();
      if (finish !== null) continue;
      if (await isAvatar(ctx, file._id)) continue;
      await ctx.storage.delete(file._id);
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.uploads.cleanupUploads, { phase: "files", cursor: page.continueCursor });
    }
    return null;
  },
});
