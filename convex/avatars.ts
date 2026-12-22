/**
 * Profile photos. Signing in with Google copies the Google picture when the account has no photo
 * and the person never picked or removed one here. Uploads go through convex/uploads.ts first
 * (`generateUploadUrl`, `registerUpload`), then `set`.
 *
 * Google's picture is copied to our storage instead of linked, so readers of a comment don't send
 * requests to Google and the photo doesn't break when Google rotates the URL.
 */
import { vGoogleProfile } from "@convex-dev/auth/methods/google/server";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalAction, internalMutation, mutation, type MutationCtx } from "./_generated/server";
import { googlePhotoUrl } from "./lib/googlePhoto";
import { deletePhoto, PHOTO_TYPES, requireAccount } from "./uploads";

/** The browser sends about 40 KB; anything near this didn't come from our form. */
const MAX_AVATAR_BYTES = 1024 * 1024;

const wantsGooglePhoto = (user: Doc<"users"> | null): user is Doc<"users"> =>
  user !== null && user.avatarStorageId === undefined && user.avatarChosen !== true;

/** Runs inside the sign-in, so it only schedules the download: a slow photo can't hold up or fail a sign-in. */
export const onGoogleSignIn = internalMutation({
  args: {
    userId: v.id("users"),
    method: v.object({ name: v.literal("google"), profile: vGoogleProfile }),
  },
  returns: v.null(),
  handler: async (ctx, { userId, method: { profile } }) => {
    const url = googlePhotoUrl(profile.picture);
    if (url !== null && wantsGooglePhoto(await ctx.db.get("users", userId))) {
      await ctx.scheduler.runAfter(0, internal.avatars.copyGooglePhoto, { userId, url });
    }
    return null;
  },
});

export const copyGooglePhoto = internalAction({
  args: { userId: v.id("users"), url: v.string() },
  returns: v.null(),
  handler: async (ctx, { userId, url }) => {
    const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(10_000) });
    const type = res.headers.get("content-type")?.split(";")[0]?.trim() ?? "";
    if (!res.ok || !(PHOTO_TYPES as readonly string[]).includes(type)) return null;
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_AVATAR_BYTES) return null;
    const storageId = await ctx.storage.store(new Blob([bytes], { type }));
    await ctx.runMutation(internal.avatars.saveGooglePhoto, { userId, storageId });
    return null;
  },
});

export const saveGooglePhoto = internalMutation({
  args: { userId: v.id("users"), storageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, { userId, storageId }) => {
    // They may have picked their own while this downloaded.
    if (wantsGooglePhoto(await ctx.db.get("users", userId))) {
      await ctx.db.patch("users", userId, { avatarStorageId: storageId });
    } else {
      await ctx.storage.delete(storageId);
    }
    return null;
  },
});

async function replace(ctx: MutationCtx, user: Doc<"users">, storageId: Id<"_storage"> | undefined): Promise<void> {
  await ctx.db.patch("users", user._id, { avatarStorageId: storageId, avatarChosen: true });
  const old = user.avatarStorageId;
  if (old !== undefined && old !== storageId) await deletePhoto(ctx, old);
}

/** Use a photo the caller just uploaded. */
export const set = mutation({
  args: { storageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, { storageId }) => {
    const user = await requireAccount(ctx);
    const row = await ctx.db
      .query("uploads")
      .withIndex("by_storage", (q) => q.eq("storageId", storageId))
      .first();
    const meta = await ctx.db.system.get("_storage", storageId);
    if (row === null || row.userId !== user._id || row.buildId !== undefined || meta === null) {
      throw new ConvexError({ code: "INVALID", message: "The photo didn’t finish uploading. Add it again." });
    }
    if (meta.size > MAX_AVATAR_BYTES) {
      throw new ConvexError({ code: "INVALID", message: "That photo is too large." });
    }
    await replace(ctx, user, storageId);
    return null;
  },
});

export const remove = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    await replace(ctx, await requireAccount(ctx), undefined);
    return null;
  },
});
