import { ConvexError, v } from "convex/values";
import { components } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalMutation, mutation, query, type MutationCtx } from "./_generated/server";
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
    await ctx.db.patch("users", user._id, { displayName: name.length > 0 ? name : undefined });
    return null;
  },
});

// ---------------------------------------------------------------------------
// Anonymous -> account carry-over
//
// Flow (client):
//   1. While still anonymous: `const ticket = await prepareUpgrade()`.
//      Keep it in memory (or sessionStorage) for the next step.
//   2. Sign up or sign in (the session switches to the real account).
//   3. `await claimUpgrade({ ticket })`: re-owns the anonymous user's builds,
//      votes and comments.
// prepareUpgrade returns null when the visitor is not anonymous or has
// nothing to carry over, in which case skip step 3.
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
      const build = await ctx.db.get("builds", vote.buildId);
      if (build !== null) {
        await ctx.db.patch("builds", build._id, { voteCount: Math.max(0, build.voteCount - 1) });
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
