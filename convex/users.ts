import { ConvexError, v } from "convex/values";
import { components } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalMutation, mutation, query, type MutationCtx } from "./_generated/server";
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

export const createPasswordUser = internalMutation({
  args: {
    method: v.object({ name: v.literal("usernamePassword"), profile: v.object({}) }),
  },
  returns: v.id("users"),
  handler: async (ctx) => {
    return await ctx.db.insert("users", { isAnonymous: false });
  },
});

// ---------------------------------------------------------------------------
// Viewer
// ---------------------------------------------------------------------------

const vViewer = v.union(
  v.null(),
  v.object({
    id: v.id("users"),
    isAnonymous: v.boolean(),
    /** The sign-in email (stored as the username); null for anonymous users. */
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
    const isAnonymous = user.isAnonymous === true;
    const email = isAnonymous
      ? null
      : await ctx.runQuery(components.authUsername.public.getUsername, { userId: id });
    return {
      id,
      isAnonymous,
      email,
      displayName: user.displayName ?? null,
      role: user.role ?? null,
      merged: user.mergedInto !== undefined,
    };
  },
});

/** "sam.amanat@example.com" -> "sam.amanat" (trimmed to the display name limit). */
function nameFromEmail(email: string): string {
  const local = email.split("@")[0]?.trim() ?? "";
  return (local.length > 0 ? local : email).slice(0, 40);
}

/**
 * Give an account its default display name (from the email) if it has none.
 * Community lists read `users.displayName` per row instead of calling the
 * username component per row. Idempotent; the client calls it after sign-up
 * and sign-in (AccountSync in lib/auth/client.ts). The create callback can't
 * do this: the method's profile is empty and the username is set after it runs.
 */
export const ensureProfile = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const user = await requireViewer(ctx);
    if (user.isAnonymous === true || user.displayName !== undefined) return null;
    const email = await ctx.runQuery(components.authUsername.public.getUsername, { userId: user._id });
    if (email === null) return null;
    const name = nameFromEmail(email);
    await ctx.db.patch("users", user._id, { displayName: isReservedName(name) ? "Member" : name });
    return null;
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
// way the UI signs up or in):
//   1. While still anonymous: `const ticket = await prepareUpgrade()`, saved
//      to sessionStorage.
//   2. Sign up or sign in (the session switches to the real account).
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
    const userId = await ctx.runQuery(components.authUsername.public.getUserIdByUsername, {
      username: email,
    });
    if (userId === null) throw new ConvexError(`No account for ${email}`);
    const id = ctx.db.normalizeId("users", userId);
    if (id === null) throw new ConvexError(`Bad user id ${userId}`);
    await ctx.db.patch("users", id, { role: role ?? undefined });
    return id;
  },
});
