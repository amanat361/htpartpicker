/**
 * Convex Auth v2 wiring.
 *
 * Two sign-in methods:
 *
 * 1. Anonymous (`signInAnonymously`). Every visitor silently becomes an
 *    anonymous user the first time they save something. @convex-dev/auth 2.1
 *    ships this method but keeps it internal ("not public until the anonymous
 *    sign-in method is ready"), so it is rebuilt here from the same public
 *    core pieces the package uses: `auth.bindMethod` plus a local copy of its
 *    anonymous component (convex/components/authAnonymous). Swap to
 *    `setupAnonymous` from the package once it is exported; the method name
 *    ("anonymous") and the createUser callback stay the same.
 *
 * 2. Email + password, implemented with the username + password method
 *    (`signUpWithUsernamePassword` / `signInWithUsernamePassword`) where the
 *    username is the email address. The v2 email + password method requires
 *    Resend and a verified sending domain for its validation links, which we
 *    don't have yet. Consequence: emails are not verified.
 *    TODO(auth): once a sending domain exists, move to `setupEmailPassword`
 *    (validated email, password reset by email). Until then there is no
 *    password reset; `changePassword` works for signed-in users.
 *
 * Anonymous -> account carry-over: see `prepareUpgrade` / `claimUpgrade` in
 * convex/users.ts. The sign-up/sign-in mutations run through the Next.js
 * auth proxy without the caller's anonymous session, so the callbacks here
 * can't see who the anonymous user was; a one-time ticket bridges the two.
 *
 * Next.js: list `signInAnonymously`, `signUpWithUsernamePassword` and
 * `signInWithUsernamePassword` in the `signIn` allowlist of
 * `setupConvexAuthServer` (lib/auth/server.ts).
 */
import {
  type FunctionReference,
  type GenericDataModel,
  type GenericMutationCtx,
  type RegisteredMutation,
} from "convex/server";
import { v, type Infer } from "convex/values";
import { setupConvexAuth } from "@convex-dev/auth/server";
import { setupUsernamePassword } from "@convex-dev/auth/methods/username-password/server";
import { components, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";

const auth = setupConvexAuth({
  component: components.auth,
  // Anonymous visitors keep their builds as long as they come back at least
  // once a quarter; a year at most per session.
  sessionMaxLifetimeSeconds: 365 * 24 * 60 * 60,
  refreshInactivityTimeoutSeconds: 90 * 24 * 60 * 60,
});

export const { signOut, refreshSession, isAuthenticated } = auth;

export const { signUpWithUsernamePassword, signInWithUsernamePassword, changePassword } =
  setupUsernamePassword(auth, {
    component: components.authPassword,
    usernameComponent: components.authUsername,
  }).attachUserCallbacks({
    createUser: internal.users.createPasswordUser,
  });

// ---------------------------------------------------------------------------
// Anonymous method (see file comment)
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
type SignInComplete = Infer<typeof vSignInComplete>;
type EmptyProfile = Record<string, never>;

/** The slice of the core's internal `bindMethod` this file relies on. */
type BindMethod = (options: {
  name: "anonymous";
  createUser: FunctionReference<
    "mutation",
    "internal",
    { method: { name: "anonymous"; profile: EmptyProfile } },
    Id<"users">
  >;
}) => {
  authMutation: (fn: {
    args: Record<string, never>;
    returns: typeof vSignInComplete;
    handler: (
      ctx: GenericMutationCtx<GenericDataModel> & {
        convexAuth: {
          completeSignUp(args: {
            profile: EmptyProfile;
            authenticatedBy: object;
          }): Promise<TokenBundle>;
        };
      },
      args: Record<string, never>,
    ) => Promise<SignInComplete>;
  }) => RegisteredMutation<"public", Record<string, never>, Promise<SignInComplete>>;
};

const bindMethod = (auth as unknown as { bindMethod?: BindMethod }).bindMethod;
if (typeof bindMethod !== "function") {
  throw new Error(
    "@convex-dev/auth no longer exposes bindMethod; switch convex/auth.ts to the package's setupAnonymous.",
  );
}

const anonymous = bindMethod({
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
  handler: async (ctx) => {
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
