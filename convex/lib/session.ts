/** Auth helpers for queries and mutations. */
import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

/** The signed-in user's id (anonymous or not), or null. */
export async function viewerId(ctx: QueryCtx | MutationCtx): Promise<Id<"users"> | null> {
  return await getAuthUserId(ctx);
}

/** The signed-in user's id; throws when signed out. */
export async function requireViewerId(ctx: QueryCtx | MutationCtx): Promise<Id<"users">> {
  const id = await getAuthUserId(ctx);
  if (id === null) {
    throw new ConvexError({ code: "NOT_SIGNED_IN", message: "Sign in first." });
  }
  return id;
}

export async function requireViewer(ctx: QueryCtx | MutationCtx): Promise<Doc<"users">> {
  const id = await requireViewerId(ctx);
  const user = await ctx.db.get("users", id);
  if (user === null) {
    throw new ConvexError({ code: "NOT_SIGNED_IN", message: "Sign in first." });
  }
  return user;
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
