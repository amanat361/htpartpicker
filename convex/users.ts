import { vGoogleProfile } from "@convex-dev/auth/methods/google/server";
import { ConvexError, v } from "convex/values";
import { components } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { isEmail, normalizeEmail } from "./lib/email";
import { isReservedName } from "./lib/names";
import { randomId, requireViewer, viewerId } from "./lib/session";

// ---------------------------------------------------------------------------
// Convex Auth user callbacks (wired in convex/auth.ts)
// ---------------------------------------------------------------------------

export const createAnonymousUser = internalMutation({
  args: {
    method: v.object({ name: v.literal("anonymous"), profile: v.object({}) }),
  },
  returns: v.id("users"),
  handler: async (ctx) => {
    return await ctx.db.insert("users", { isAnonymous: true });
  },
});

/** The account that proved it owns this address (normalized), if any. */
async function accountByEmail(ctx: QueryCtx | MutationCtx, email: string): Promise<Id<"users"> | null> {
  const user = await ctx.db
    .query("users")
    .withIndex("by_email", (q) => q.eq("email", email))
    .unique();
  return user?._id ?? null;
}

export const idByEmail = internalQuery({
  args: { email: v.string() },
  returns: v.union(v.id("users"), v.null()),
  handler: async (ctx, { email }) => await accountByEmail(ctx, email),
});

export const createEmailUser = internalMutation({
  args: {
    method: v.object({ name: v.literal("emailCode"), profile: v.object({ email: v.string() }) }),
  },
  returns: v.id("users"),
  handler: async (ctx, { method: { profile } }) => {
    return await ctx.db.insert("users", {
      isAnonymous: false,
      email: profile.email,
      displayName: defaultName(nameFromEmail(profile.email)),
    });
  },
});

/**
 * First sign-in with a Google account. When someone already proved they own the
 * same address, this returns their account instead of making a second one; Google
 * is then linked to it for good.
 */
export const createGoogleUser = internalMutation({
  args: { method: v.object({ name: v.literal("google"), profile: vGoogleProfile }) },
  returns: v.id("users"),
  handler: async (ctx, { method: { profile } }) => {
    // An address Google hasn't verified proves nothing, so it is never matched or stored.
    const email = profile.emailVerified && profile.email ? normalizeEmail(profile.email) : undefined;
    if (email !== undefined) {
      const existing = await accountByEmail(ctx, email);
      if (existing !== null) return existing;
    }
    // First name only: the display name is public on builds and comments.
    const firstName = profile.name?.trim().split(/\s+/)[0];
    return await ctx.db.insert("users", {
      isAnonymous: false,
      email,
      displayName: defaultName(firstName || (email ? nameFromEmail(email) : "")),
    });
  },
});

/** "sam.amanat@example.com" -> "sam.amanat" */
function nameFromEmail(email: string): string {
  return email.split("@")[0] ?? "";
}

/** A starting display name, within the limits `setDisplayName` enforces. */
function defaultName(name: string): string {
  const clean = name.trim().slice(0, 40);
  return clean === "" || isReservedName(clean) ? "Member" : clean;
}

// ---------------------------------------------------------------------------
// Viewer
// ---------------------------------------------------------------------------

const vViewer = v.union(
  v.null(),
  v.object({
    id: v.id("users"),
    isAnonymous: v.boolean(),
    /** The verified sign-in email; null for anonymous users. */
    email: v.union(v.string(), v.null()),
    displayName: v.union(v.string(), v.null()),
    role: v.union(v.literal("admin"), v.null()),
    /**
     * An anonymous user whose data already moved into an account (this
     * session was left open elsewhere). Writes throw MERGED; the client signs
     * the session out.
     */
    merged: v.boolean(),
  }),
);

/** The signed-in user, or null when the visitor has no session yet. */
export const viewer = query({
  args: {},
  returns: vViewer,
  handler: async (ctx) => {
    const id = await viewerId(ctx);
    if (id === null) return null;
    const user = await ctx.db.get("users", id);
    if (user === null) return null;
    return {
      id,
      isAnonymous: user.isAnonymous === true,
      email: user.email ?? null,
      displayName: user.displayName ?? null,
      role: user.role ?? null,
      merged: user.mergedInto !== undefined,
    };
  },
});

export const setDisplayName = mutation({
  args: { displayName: v.string() },
  returns: v.null(),
  handler: async (ctx, { displayName }) => {
    const user = await requireViewer(ctx);
    const name = displayName.trim().replace(/\s+/g, " ");
    if (name.length > 40) {
      throw new ConvexError({ code: "INVALID", message: "Keep it under 40 characters." });
    }
    // The site's own name is kept for staff picks (convex/community.ts).
    if (isReservedName(name)) {
      throw new ConvexError({ code: "INVALID", message: "That name is reserved. Pick another." });
    }
    await ctx.db.patch("users", user._id, { displayName: name.length > 0 ? name : undefined });
    return null;
  },
});

// ---------------------------------------------------------------------------
// Anonymous -> account carry-over
//
// Flow (client, all inside `useAccountAuth` in lib/auth/client.ts, the only
// way the UI signs in):
//   1. While still anonymous: `const ticket = await prepareUpgrade()`, saved
//      to sessionStorage.
//   2. Sign in (the session switches to the real account).
//   3. `claimUpgrade({ ticket })` re-owns the anonymous user's builds, votes
//      and comments. `AccountSync` runs it once the account session is live,
//      and again on the next load if the tab reloaded in between.
// prepareUpgrade returns null when the visitor is not anonymous or owns
// nothing, in which case there is no step 3.
//
// Known gap: a ticket only exists in the tab that made it. Signing up on
// device B leaves device A's anonymous builds where they are until the
// visitor signs in on device A (which carries them over then).
//
// TODO(cleanup): a daily cron that deletes anonymous users (their builds,
// votes, comments, buildStats, upgrade tickets and authAnonymous account) with
// no live session for over a year, plus merged anonymous users and expired
// tickets. Sessions expire after 90 days without a visit (convex/auth.ts), so
// such builds can't be reached by anyone but a share link.
// ---------------------------------------------------------------------------

const TICKET_TTL_MS = 30 * 60 * 1000;

export const prepareUpgrade = mutation({
  args: {},
  returns: v.union(v.string(), v.null()),
  handler: async (ctx) => {
    const id = await viewerId(ctx);
    if (id === null) return null;
    const user = await ctx.db.get("users", id);
    if (user === null || user.isAnonymous !== true || user.mergedInto !== undefined) {
      return null;
    }
    const owns =
      (await ctx.db
        .query("builds")
        .withIndex("by_owner", (q) => q.eq("ownerId", id))
        .first()) !== null ||
      (await ctx.db
        .query("votes")
        .withIndex("by_user", (q) => q.eq("userId", id))
        .first()) !== null ||
      (await ctx.db
        .query("comments")
        .withIndex("by_user", (q) => q.eq("userId", id))
        .first()) !== null;
    if (!owns) return null;
    const ticket = randomId(32);
    await ctx.db.insert("upgradeTickets", {
      ticket,
      fromUserId: id,
      expiresAt: Date.now() + TICKET_TTL_MS,
    });
    return ticket;
  },
});

export const claimUpgrade = mutation({
  args: { ticket: v.string() },
  returns: v.object({ builds: v.number(), votes: v.number(), comments: v.number() }),
  handler: async (ctx, { ticket }) => {
    const user = await requireViewer(ctx);
    if (user.isAnonymous === true) {
      throw new ConvexError({ code: "INVALID", message: "Sign in to an account first." });
    }
    const row = await ctx.db
      .query("upgradeTickets")
      .withIndex("by_ticket", (q) => q.eq("ticket", ticket))
      .unique();
    if (row === null || row.expiresAt < Date.now()) {
      if (row !== null) await ctx.db.delete("upgradeTickets", row._id);
      return { builds: 0, votes: 0, comments: 0 };
    }
    await ctx.db.delete("upgradeTickets", row._id);
    const from = await ctx.db.get("users", row.fromUserId);
    if (from === null || from.isAnonymous !== true || from._id === user._id) {
      return { builds: 0, votes: 0, comments: 0 };
    }
    const moved = await moveUserData(ctx, from._id, user._id);
    await ctx.db.patch("users", from._id, { mergedInto: user._id });
    return moved;
  },
});

async function moveUserData(
  ctx: MutationCtx,
  fromId: Id<"users">,
  toId: Id<"users">,
): Promise<{ builds: number; votes: number; comments: number }> {
  const builds = await ctx.db
    .query("builds")
    .withIndex("by_owner", (q) => q.eq("ownerId", fromId))
    .collect();
  for (const b of builds) {
    await ctx.db.patch("builds", b._id, { ownerId: toId });
  }

  const votes = await ctx.db
    .query("votes")
    .withIndex("by_user", (q) => q.eq("userId", fromId))
    .collect();
  for (const vote of votes) {
    const existing = await ctx.db
      .query("votes")
      .withIndex("by_build_user", (q) => q.eq("buildId", vote.buildId).eq("userId", toId))
      .unique();
    if (existing !== null) {
      // Both voted for the same build: keep one vote.
      await ctx.db.delete("votes", vote._id);
      const stats = await ctx.db
        .query("buildStats")
        .withIndex("by_build", (q) => q.eq("buildId", vote.buildId))
        .unique();
      if (stats !== null) {
        await ctx.db.patch("buildStats", stats._id, { voteCount: Math.max(0, stats.voteCount - 1) });
      }
    } else {
      await ctx.db.patch("votes", vote._id, { userId: toId });
    }
  }

  const comments = await ctx.db
    .query("comments")
    .withIndex("by_user", (q) => q.eq("userId", fromId))
    .collect();
  for (const c of comments) {
    await ctx.db.patch("comments", c._id, { userId: toId });
  }

  return { builds: builds.length, votes: votes.length, comments: comments.length };
}

// ---------------------------------------------------------------------------
// Admin bootstrap (run from the CLI):
//   bunx convex run users:setRole '{"email":"sam@example.com","role":"admin"}'
// ---------------------------------------------------------------------------

export const setRole = internalMutation({
  args: { email: v.string(), role: v.union(v.literal("admin"), v.null()) },
  returns: v.id("users"),
  handler: async (ctx, { email, role }) => {
    const id = await accountByEmail(ctx, normalizeEmail(email));
    if (id === null) throw new ConvexError(`No account for ${email}`);
    await ctx.db.patch("users", id, { role: role ?? undefined });
    return id;
  },
});

/**
 * One-off: accounts from when the email was a username get it as their email, so
 * Google or a code for that address opens them. Whoever can read the inbox gets
 * the account, which is who it belongs to.
 */
export const migrateUsernames = internalMutation({
  args: {},
  returns: v.object({ moved: v.number(), skipped: v.number() }),
  handler: async (ctx) => {
    let moved = 0;
    let skipped = 0;
    for await (const user of ctx.db.query("users")) {
      if (user.isAnonymous === true || user.email !== undefined) continue;
      const username = await ctx.runQuery(components.authUsername.public.getUsername, { userId: user._id });
      const email = username === null ? null : normalizeEmail(username);
      if (email === null || !isEmail(email) || (await accountByEmail(ctx, email)) !== null) {
        skipped++;
        continue;
      }
      await ctx.db.patch("users", user._id, { email });
      moved++;
    }
    return { moved, skipped };
  },
});
