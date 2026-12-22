/**
 * Convex Auth v2 wiring.
 *
 * Three sign-in methods:
 *
 * 1. Anonymous (`signInAnonymously`). Every visitor silently becomes an
 *    anonymous user the first time they save something. @convex-dev/auth 2.1
 *    ships this method but keeps it internal, so it is rebuilt here on
 *    `auth.bindMethod` plus a local copy of its component. Swap to the
 *    package's `setupAnonymous` once it is exported.
 *
 * 2. Google (`startSignInWithGoogle` / `completeSignInWithGoogle`), the
 *    package's method.
 *
 * 3. Emailed code (`requestEmailCode` / `signInWithEmailCode`), ours. The
 *    package's magic link only works in the browser that asked for it, which
 *    breaks on phones: mail apps open links in their own browser. Ours emails a
 *    6-digit code to type where you started, plus a link that types it for you.
 *    Its createUser also gets the address (the package's doesn't), which is what
 *    lets both methods share accounts.
 *
 * One person, one account: `users.email` holds an address only after Google or
 * a code proved it, and both methods look the account up by it. So someone who
 * signs up with a code can use Google later and land in the same account.
 *
 * Anonymous -> account carry-over: see `prepareUpgrade` / `claimUpgrade` in
 * convex/users.ts. The user callbacks run through the auth component, where
 * `ctx.auth` is not available, so they can't see who the anonymous user was; a
 * one-time ticket bridges the two (`useAccountAuth` in lib/auth/client.ts).
 *
 * Next.js: every function here that returns a session is listed in the `signIn`
 * allowlist in lib/auth/server.ts.
 */
import {
  type FunctionReference,
  type GenericDataModel,
  type GenericMutationCtx,
  type RegisteredMutation,
} from "convex/server";
import { v, type Infer, type ObjectType, type PropertyValidators, type Validator } from "convex/values";
import { DAY, HOUR, RateLimiter } from "@convex-dev/rate-limiter";
import { setupConvexAuth } from "@convex-dev/auth/server";
import { setupGoogle } from "@convex-dev/auth/methods/google/server";
import { components, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { env, mutation } from "./_generated/server";
import { isEmail, normalizeEmail } from "./lib/email";

const auth = setupConvexAuth({
  component: components.auth,
  // Anonymous visitors keep their builds as long as they come back at least
  // once a quarter; a year at most per session. After that they get a new
  // identity and the old builds are unreachable (except by share link), so
  // the account menu tells anonymous visitors to sign in to keep them. The
  // cleanup of abandoned anonymous users is a TODO in convex/users.ts.
  sessionMaxLifetimeSeconds: 365 * 24 * 60 * 60,
  refreshInactivityTimeoutSeconds: 90 * 24 * 60 * 60,
});

export const { signOut, refreshSession, isAuthenticated } = auth;

// ---------------------------------------------------------------------------
// Google
// ---------------------------------------------------------------------------

export const { startSignInWithGoogle, completeSignInWithGoogle } = setupGoogle(auth, {
  component: components.authGoogle,
  allowedRedirectOrigins: [env.SITE_URL],
}).attachUserCallbacks({
  createUser: internal.users.createGoogleUser,
  onSignIn: internal.avatars.onGoogleSignIn,
});

// ---------------------------------------------------------------------------
// Building our own methods on the core
// ---------------------------------------------------------------------------

const vTokenBundle = v.object({
  accessToken: v.string(),
  refreshToken: v.string(),
  refreshTokenExpiresAt: v.number(),
  userId: v.string(),
});
const vSignInComplete = v.object({
  status: v.literal("complete"),
  tokens: vTokenBundle,
});
type TokenBundle = Infer<typeof vTokenBundle>;

type MethodCtx<Profile> = GenericMutationCtx<GenericDataModel> & {
  convexAuth: {
    completeSignUp(args: { profile: Profile; authenticatedBy: object }): Promise<TokenBundle>;
    completeSignIn(args: { userId: string; profile: Profile; authenticatedBy: object }): Promise<TokenBundle>;
  };
};

type Method<Profile> = {
  authMutation: <Args extends PropertyValidators, Result>(fn: {
    args: Args;
    returns: Validator<Result, "required", string>;
    handler: (ctx: MethodCtx<Profile>, args: ObjectType<Args>) => Promise<Result>;
  }) => RegisteredMutation<"public", ObjectType<Args>, Promise<Result>>;
};

/** The slice of the core's internal `bindMethod` this file relies on. */
type BindMethod = <Name extends string, Profile extends Record<string, unknown>>(options: {
  name: Name;
  createUser: FunctionReference<
    "mutation",
    "internal",
    { method: { name: Name; profile: Profile } },
    Id<"users">
  >;
}) => Method<Profile>;

const bindMethod = (auth as unknown as { bindMethod?: BindMethod }).bindMethod;
if (typeof bindMethod !== "function") {
  throw new Error(
    "@convex-dev/auth no longer exposes bindMethod; the anonymous and email code methods in convex/auth.ts need another way in.",
  );
}

// ---------------------------------------------------------------------------
// Emailed code
// ---------------------------------------------------------------------------

/**
 * Limits on the emails we send: per address so nobody's inbox gets flooded (and
 * so nobody can keep guessing codes for one address), per visitor so one script
 * can't spray many addresses, and overall to protect the sending domain.
 */
const emailLimits = new RateLimiter(components.rateLimiter, {
  codePerIp: { kind: "token bucket", rate: 20, period: HOUR },
  codePerEmail: { kind: "token bucket", rate: 5, period: HOUR },
  codePerEmailDaily: { kind: "token bucket", rate: 15, period: DAY },
  codeGlobal: { kind: "token bucket", rate: 200, period: HOUR },
});

const vRequestResult = v.union(
  v.object({ status: v.literal("sent"), browserSecret: v.string(), expiresAt: v.number() }),
  v.object({
    status: v.literal("error"),
    error: v.union(v.literal("INVALID_EMAIL"), v.literal("RATE_LIMITED")),
    retryAfterMs: v.optional(v.number()),
  }),
);

/**
 * Email a sign-in code. The browser keeps `browserSecret` and sends it back
 * with the code. The answer is the same whether or not the address has an
 * account.
 */
export const requestEmailCode = mutation({
  args: { email: v.string() },
  returns: vRequestResult,
  handler: async (ctx, args): Promise<Infer<typeof vRequestResult>> => {
    const email = normalizeEmail(args.email);
    if (!isEmail(email)) return { status: "error", error: "INVALID_EMAIL" };
    const { ip } = await ctx.meta.getRequestMetadata();
    const checks = [
      ...(ip === null ? [] : [{ name: "codePerIp" as const, key: ip }]),
      { name: "codePerEmail" as const, key: email },
      { name: "codePerEmailDaily" as const, key: email },
      { name: "codeGlobal" as const, key: undefined },
    ];
    for (const { name, key } of checks) {
      const limit = await emailLimits.limit(ctx, name, { key });
      if (!limit.ok) {
        return { status: "error", error: "RATE_LIMITED", retryAfterMs: limit.retryAfter };
      }
    }
    const { code, browserSecret, expiresAt } = await ctx.runMutation(components.authEmailCode.public.start, { email });
    await ctx.scheduler.runAfter(0, internal.email.sendSignInCode, { to: email, code });
    return { status: "sent", browserSecret, expiresAt };
  },
});

const emailCode: Method<{ email: string }> = bindMethod({
  name: "emailCode",
  createUser: internal.users.createEmailUser,
});

const vEmailSignIn = v.union(
  vSignInComplete,
  v.object({
    status: v.literal("error"),
    userError: v.object({
      error: v.union(v.literal("WRONG_CODE"), v.literal("EXPIRED"), v.literal("TOO_MANY_TRIES")),
    }),
  }),
);

/** Sign in with an emailed code. Creates the account the first time. */
export const signInWithEmailCode = emailCode.authMutation({
  args: { browserSecret: v.string(), code: v.string() },
  returns: vEmailSignIn,
  handler: async (ctx, args): Promise<Infer<typeof vEmailSignIn>> => {
    const checked = await ctx.runMutation(components.authEmailCode.public.verify, args);
    if (!checked.ok) return { status: "error", userError: { error: checked.error } };
    const profile = { email: checked.email };
    const userId: Id<"users"> | null = await ctx.runQuery(internal.users.idByEmail, profile);
    const authenticatedBy = components.authEmailCode;
    const tokens =
      userId === null
        ? await ctx.convexAuth.completeSignUp({ profile, authenticatedBy })
        : await ctx.convexAuth.completeSignIn({ userId, profile, authenticatedBy });
    return { status: "complete", tokens };
  },
});

// ---------------------------------------------------------------------------
// Anonymous
// ---------------------------------------------------------------------------

const anonymous: Method<Record<string, never>> = bindMethod({
  name: "anonymous",
  createUser: internal.users.createAnonymousUser,
});

/**
 * Mint a brand-new anonymous user and session. Each call is a new identity:
 * the client calls it once, when the visitor first saves something and has
 * no session.
 */
export const signInAnonymously = anonymous.authMutation({
  args: {},
  returns: vSignInComplete,
  handler: async (ctx): Promise<Infer<typeof vSignInComplete>> => {
    const tokens = await ctx.convexAuth.completeSignUp({
      profile: {},
      authenticatedBy: components.authAnonymous,
    });
    await ctx.runMutation(components.authAnonymous.public.createAnonymousAccount, {
      userId: tokens.userId,
    });
    return { status: "complete", tokens };
  },
});
