import { v, type Infer } from "convex/values";
import { mutation } from "./_generated/server";

const CODE_TTL_MS = 10 * 60 * 1000;
/** With 6 digits, five guesses is a 1 in 200,000 chance per code sent. */
const MAX_TRIES = 5;

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function randomHex(bytes: number): string {
  const buf = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Six digits, each equally likely (values past the last full million are redrawn). */
function randomCode(): string {
  const limit = 4_294_000_000;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0]! >= limit);
  return String(buf[0]! % 1_000_000).padStart(6, "0");
}

/**
 * Make a code for an address. The caller emails `code` and gives
 * `browserSecret` to the browser that asked, never the other way round.
 */
export const start = mutation({
  args: { email: v.string() },
  returns: v.object({ code: v.string(), browserSecret: v.string(), expiresAt: v.number() }),
  handler: async (ctx, { email }) => {
    const now = Date.now();
    const expired = await ctx.db
      .query("challenges")
      .withIndex("by_expiresAt", (q) => q.lt("expiresAt", now))
      .take(20);
    for (const row of expired) await ctx.db.delete("challenges", row._id);

    const code = randomCode();
    const browserSecret = randomHex(32);
    const expiresAt = now + CODE_TTL_MS;
    await ctx.db.insert("challenges", {
      email,
      secretHash: await sha256Hex(browserSecret),
      codeHash: await sha256Hex(`${browserSecret}:${code}`),
      tries: 0,
      expiresAt,
    });
    return { code, browserSecret, expiresAt };
  },
});

const vVerifyResult = v.union(
  v.object({ ok: v.literal(true), email: v.string() }),
  v.object({
    ok: v.literal(false),
    /** EXPIRED also covers codes already used and secrets we never issued. */
    error: v.union(v.literal("WRONG_CODE"), v.literal("EXPIRED"), v.literal("TOO_MANY_TRIES")),
  }),
);

/**
 * Check a code and use it up. Returns errors instead of throwing, so a wrong
 * try is counted (a throw would roll the count back).
 */
export const verify = mutation({
  args: { browserSecret: v.string(), code: v.string() },
  returns: vVerifyResult,
  handler: async (ctx, { browserSecret, code }): Promise<Infer<typeof vVerifyResult>> => {
    const secretHash = await sha256Hex(browserSecret);
    const row = await ctx.db
      .query("challenges")
      .withIndex("by_secretHash", (q) => q.eq("secretHash", secretHash))
      .unique();
    if (row === null || row.expiresAt < Date.now()) return { ok: false, error: "EXPIRED" };
    if (row.tries >= MAX_TRIES) return { ok: false, error: "TOO_MANY_TRIES" };
    if ((await sha256Hex(`${browserSecret}:${code}`)) !== row.codeHash) {
      const tries = row.tries + 1;
      await ctx.db.patch("challenges", row._id, { tries });
      return { ok: false, error: tries >= MAX_TRIES ? "TOO_MANY_TRIES" : "WRONG_CODE" };
    }
    await ctx.db.delete("challenges", row._id);
    return { ok: true, email: row.email };
  },
});
