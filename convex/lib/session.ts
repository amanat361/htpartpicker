/** Auth helpers for queries and mutations. */
import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

/** The signed-in user's id (anonymous or not), or null. */
export async function viewerId(ctx: QueryCtx | MutationCtx): Promise<Id<"users"> | null> {
  return await getAuthUserId(ctx);
}

/**
 * The signed-in user, for writes. Throws NOT_SIGNED_IN when signed out, and
 * MERGED when the session belongs to an anonymous user whose data already
 * moved into an account (an anonymous tab or device left open after sign-up):
 * writes there would land on a user nothing reads any more. The client
 * (`AccountSync` in lib/auth/client.ts) signs such sessions out.
 */
export async function requireViewer(ctx: QueryCtx | MutationCtx): Promise<Doc<"users">> {
  const id = await getAuthUserId(ctx);
  const user = id === null ? null : await ctx.db.get("users", id);
  if (user === null) {
    throw new ConvexError({ code: "NOT_SIGNED_IN", message: "Sign in first." });
  }
  if (user.mergedInto !== undefined) {
    throw new ConvexError({
      code: "MERGED",
      message: "These builds moved to your account. Sign in to keep going.",
    });
  }
  return user;
}

/** The signed-in user's id; throws like `requireViewer`. */
export async function requireViewerId(ctx: QueryCtx | MutationCtx): Promise<Id<"users">> {
  return (await requireViewer(ctx))._id;
}

export async function requireAdmin(ctx: QueryCtx | MutationCtx): Promise<Doc<"users">> {
  const user = await requireViewer(ctx);
  if (user.role !== "admin") {
    throw new ConvexError({ code: "FORBIDDEN", message: "Admins only." });
  }
  return user;
}

/** URL-safe random id from crypto.getRandomValues (no ambiguous padding). */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

export function randomId(length: number, alphabet: string = ALPHABET): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = "";
  // 256 % 56 != 0, so reject the biased tail.
  const limit = 256 - (256 % alphabet.length);
  let i = 0;
  while (out.length < length) {
    if (i >= bytes.length) {
      crypto.getRandomValues(bytes);
      i = 0;
    }
    const b = bytes[i++];
    if (b < limit) out += alphabet[b % alphabet.length];
  }
  return out;
}
