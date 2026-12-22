import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { CATEGORY_KEYS, SLOT_KEYS, TIERS } from "../lib/catalog/types";

const literals = <T extends string>(values: readonly T[]) => {
  const [a, b, ...rest] = values.map((x) => v.literal(x));
  return v.union(a, b, ...rest);
};

export const vCategory = literals(CATEGORY_KEYS);
export const vSlot = literals(SLOT_KEYS);
export const vTier = literals(TIERS);
export const vVisibility = v.union(
  v.literal("private"),
  v.literal("unlisted"),
  v.literal("public"),
);

export const vPrice = v.object({
  retailer: v.string(),
  price: v.number(),
  url: v.string(),
});

export const vBuildItem = v.object({
  slot: vSlot,
  productId: v.id("products"),
  /** Speakers: individual speakers (a pair counts 2). Others: units. */
  qty: v.number(),
  /** Name of the chosen finish; unset means the default (lib/catalog/finish.ts). */
  finish: v.optional(v.string()),
});

export const vRoom = v.object({
  widthFt: v.number(),
  lengthFt: v.number(),
  heightFt: v.number(),
  seatDistanceFt: v.number(),
  rows: v.number(),
  seatsPerRow: v.number(),
  /** Which wall the display is on ("front", "long", free text from the planner). */
  displayWall: v.optional(v.string()),
});

export const vFinish = v.object({
  name: v.string(),
  hex: v.optional(v.string()),
  imageUrl: v.optional(v.string()),
});

/** Catalog fields shared by the table and the seed mutation's args. */
export const productFields = {
  slug: v.string(),
  category: vCategory,
  brand: v.string(),
  model: v.string(),
  name: v.string(),
  family: v.union(v.string(), v.null()),
  releaseYear: v.union(v.number(), v.null()),
  msrp: v.union(v.number(), v.null()),
  prices: v.array(vPrice),
  priceCheckedAt: v.string(),
  productUrl: v.union(v.string(), v.null()),
  imageUrl: v.union(v.string(), v.null()),
  summary: v.string(),
  highlights: v.array(v.string()),
  tier: vTier,
  /** Category-specific; validated by lib/catalog spec schemas on write. */
  specs: v.record(v.string(), v.any()),
  /** Cabinet finishes, most common first. `imageUrl` is the source photo. */
  finishes: v.optional(v.array(vFinish)),
};

export const buildFields = {
  ownerId: v.id("users"),
  name: v.string(),
  shareId: v.string(),
  layout: v.string(),
  items: v.array(vBuildItem),
  room: v.optional(vRoom),
  notes: v.optional(v.string()),
  visibility: vVisibility,
  title: v.optional(v.string()),
  description: v.optional(v.string()),
  photoIds: v.array(v.id("_storage")),
  clonedFrom: v.optional(v.id("builds")),
  publishedAt: v.optional(v.number()),
  updatedAt: v.number(),
};

export const vBuild = v.object({
  _id: v.id("builds"),
  _creationTime: v.number(),
  ...buildFields,
});

export const vReportKind = v.union(v.literal("price"), v.literal("specs"), v.literal("photo"), v.literal("other"));

export default defineSchema({
  users: defineTable({
    /** True for the silent per-visitor account; false once signed up. */
    isAnonymous: v.optional(v.boolean()),
    /** Lower case, and only set once Google or an emailed code proved it. Accounts are found by it. */
    email: v.optional(v.string()),
    displayName: v.optional(v.string()),
    role: v.optional(v.literal("admin")),
    /** Profile photo (convex/avatars.ts), shown on published builds and comments. */
    avatarStorageId: v.optional(v.id("_storage")),
    /**
     * Set once the person picks or removes a photo themselves. Google sign-ins
     * leave the photo alone from then on.
     */
    avatarChosen: v.optional(v.boolean()),
    /** Set on an anonymous user whose data moved into a real account. */
    mergedInto: v.optional(v.id("users")),
  })
    .index("by_email", ["email"])
    .index("by_avatar", ["avatarStorageId"]),

  products: defineTable({
    ...productFields,
    /** Uploaded copy of the image (image pipeline); wins over imageUrl. */
    imageStorageId: v.optional(v.id("_storage")),
    /**
     * The URL that copy came from. When it isn't `imageUrl` any more, the
     * next ingest replaces the copy. Unset on copies made before this field:
     * those match `imageUrl`.
     */
    imageSource: v.optional(v.string()),
    /** min(prices) else msrp else null. */
    bestPrice: v.union(v.number(), v.null()),
    /** brand + model + name (+ family words), lowercased. */
    searchText: v.string(),
    hidden: v.boolean(),
  })
    .index("by_slug", ["slug"])
    .index("by_category", ["category", "bestPrice"])
    .index("by_family", ["family"])
    .index("by_imageStorage", ["imageStorageId"])
    .searchIndex("search", {
      searchField: "searchText",
      filterFields: ["category", "hidden"],
    }),

  /**
   * Uploaded copies of finish photos, one row per product and source URL (the
   * finish's `imageUrl`), so the daily file sweep can look a file up by index
   * and a changed URL simply stops matching its old copy. A finish that uses
   * the product's main photo has no row (convex/lib/productImage.ts).
   */
  finishImages: defineTable({
    productId: v.id("products"),
    source: v.string(),
    storageId: v.id("_storage"),
  })
    .index("by_product", ["productId", "source"])
    .index("by_storage", ["storageId"]),

  builds: defineTable(buildFields)
    .index("by_owner", ["ownerId", "updatedAt"])
    .index("by_shareId", ["shareId"]),

  /**
   * Community counters for a build, one row per build, kept out of `builds`
   * so a vote or comment doesn't invalidate every subscriber of the build
   * (which loads all its products) or conflict with the owner's edits.
   * `visibility` and `publishedAt` mirror the build (written together with
   * it) so the community lists can be read from this table's indexes alone.
   */
  buildStats: defineTable({
    buildId: v.id("builds"),
    voteCount: v.number(),
    commentCount: v.number(),
    visibility: vVisibility,
    publishedAt: v.optional(v.number()),
  })
    .index("by_build", ["buildId"])
    .index("by_visibility_votes", ["visibility", "voteCount"])
    .index("by_visibility_published", ["visibility", "publishedAt"]),

  votes: defineTable({
    buildId: v.id("builds"),
    userId: v.id("users"),
  })
    .index("by_build_user", ["buildId", "userId"])
    .index("by_user", ["userId"]),

  comments: defineTable({
    buildId: v.id("builds"),
    userId: v.id("users"),
    body: v.string(),
    createdAt: v.number(),
  })
    .index("by_build", ["buildId", "createdAt"])
    .index("by_user", ["userId"]),

  /**
   * Build photo uploads (convex/uploads.ts). A row is written when an upload
   * URL is handed out (the per-user rate limit counts these), gets its
   * `storageId` once the file is stored and its `buildId` once a publish
   * attaches it. Only the uploader can attach a file, and only to one build.
   * A daily cron deletes rows (and files) never attached after 24 hours.
   */
  uploads: defineTable({
    userId: v.id("users"),
    createdAt: v.number(),
    storageId: v.optional(v.id("_storage")),
    buildId: v.optional(v.id("builds")),
  })
    .index("by_user", ["userId", "createdAt"])
    .index("by_storage", ["storageId"])
    .index("by_build", ["buildId", "createdAt"]),

  /**
   * Mistakes in the catalog that visitors point out (convex/reports.ts). No
   * user is stored: admins only need to know what's wrong.
   */
  reports: defineTable({
    productId: v.id("products"),
    kind: vReportKind,
    note: v.string(),
    status: v.union(v.literal("open"), v.literal("done")),
    createdAt: v.number(),
  }).index("by_status", ["status", "createdAt"]),

  /**
   * One-time tickets that carry an anonymous visitor's data into the account
   * they sign up for or sign in to (see convex/users.ts).
   */
  upgradeTickets: defineTable({
    ticket: v.string(),
    fromUserId: v.id("users"),
    expiresAt: v.number(),
  }).index("by_ticket", ["ticket"]),
});
