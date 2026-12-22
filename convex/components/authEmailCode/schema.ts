import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // One row per code sent. Deleted when it signs someone in, or by a later
  // `start` once it has expired.
  challenges: defineTable({
    /** Normalized (lower case) address the code went to. */
    email: v.string(),
    /** SHA-256 of the secret the requesting browser holds. */
    secretHash: v.string(),
    /** SHA-256 of secret + code: useless without the secret. */
    codeHash: v.string(),
    /** Wrong codes tried so far. */
    tries: v.number(),
    expiresAt: v.number(),
  })
    .index("by_secretHash", ["secretHash"])
    .index("by_expiresAt", ["expiresAt"]),
});
