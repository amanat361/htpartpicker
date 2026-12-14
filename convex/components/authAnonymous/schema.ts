import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // One row per anonymous identity, holding its app user id. An anonymous
  // identity is never signed in again (the session is the identity), so the
  // table has no index.
  accounts: defineTable({
    userId: v.string(),
  }),
});
