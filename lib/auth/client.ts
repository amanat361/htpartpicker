"use client";
/**
 * Client helpers for the anonymous-first flow.
 *
 * - `useEnsureSession()` returns `ensureSession()`: call it right before the
 *   first write (create build, add to build). It waits for auth to hydrate,
 *   recovers a cookie session if the browser has one, and only then signs
 *   the visitor in anonymously through the /auth/signin proxy.
 * - `useAccountAuth()` is the only way the UI signs up or signs in. It checks
 *   the email format, prepares the carry-over ticket while still anonymous
 *   (saved to sessionStorage), then signs in. Signing in over an anonymous
 *   session runs inside the auth client's `withSignInPending`, so the Convex
 *   client picks up the new token right away (see `useAccountAuth`).
 * - `<AccountSync />` (mounted once in app/providers.tsx) finishes the
 *   carry-over once the account session is live, retries it on the next load
 *   if the tab reloaded in between, gives new accounts their default display
 *   name, and signs out anonymous sessions whose data moved to an account.
 */
import { useAuthActions } from "@convex-dev/auth/react";
import {
  useSignInWithUsernamePassword,
  useSignUpWithUsernamePassword,
} from "@convex-dev/auth/methods/username-password/react";
import { ConvexHttpClient } from "convex/browser";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { useCallback, useContext, useEffect, useRef } from "react";
import { api } from "@/convex/_generated/api";
// Not an entry point of the package; the same module the provider's file-path
// import (lib/auth/provider.tsx) loads. Pinned to @convex-dev/auth 2.1.0.
import { AuthClientContext } from "../../node_modules/@convex-dev/auth/dist/react/client.js";

type SlimTokens = { accessToken: string; userId: string };
type SlimSignIn = { status: "complete"; tokens: SlimTokens };

const SIGN_IN_ROUTE = "/auth/signin";
const REFRESH_ROUTE = "/auth/refresh";
const TICKET_KEY = "ht-carry-over-ticket";

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

/** The `code` of a ConvexError thrown by our functions ("MERGED", ...), else null. */
export function convexErrorCode(error: unknown): string | null {
  if (!(error instanceof ConvexError)) return null;
  const data: unknown = error.data;
  if (typeof data === "object" && data !== null && "code" in data && typeof data.code === "string") {
    return data.code;
  }
  return null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Client-side email check. The server stores whatever username it is given
 * (see convex/auth.ts), so this is the only format check there is.
 */
export function isEmail(value: string): boolean {
  return value.length <= 100 && EMAIL_RE.test(value);
}

function readTicket(): string | null {
  try {
    return sessionStorage.getItem(TICKET_KEY);
  } catch {
    return null;
  }
}

function writeTicket(ticket: string | null) {
  try {
    if (ticket === null) sessionStorage.removeItem(TICKET_KEY);
    else sessionStorage.setItem(TICKET_KEY, ticket);
  } catch {
    // Storage blocked: the carry-over still runs in this page view.
    memoryTicket = ticket;
    return;
  }
  memoryTicket = ticket;
}

/** Fallback when sessionStorage throws (some private modes). */
let memoryTicket: string | null = null;

function currentTicket(): string | null {
  return readTicket() ?? memoryTicket;
}

/** Ask the refresh route for a session from the httpOnly cookie, if any. */
async function recoverCookieSession(): Promise<SlimTokens | null> {
  try {
    const res = await fetch(REFRESH_ROUTE, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    const body = (await res.json()) as { tokens?: SlimTokens | null };
    return body.tokens ?? null;
  } catch {
    return null;
  }
}

/** Resolves once Convex auth has hydrated (isLoading false). */
function useAuthHydrated() {
  const { isLoading } = useConvexAuth();
  const loadingRef = useRef(isLoading);
  const waiters = useRef<(() => void)[]>([]);
  loadingRef.current = isLoading;
  useEffect(() => {
    if (isLoading) return;
    const pending = waiters.current;
    waiters.current = [];
    for (const resolve of pending) resolve();
  }, [isLoading]);
  return useCallback(
    () =>
      loadingRef.current
        ? new Promise<void>((resolve) => {
            waiters.current.push(resolve);
          })
        : Promise.resolve(),
    [],
  );
}

// ---------------------------------------------------------------------------
// ensureSession
// ---------------------------------------------------------------------------

export function useEnsureSession() {
  const { isAuthenticated } = useConvexAuth();
  const { setSession } = useAuthActions();
  const hydrated = useAuthHydrated();
  const authRef = useRef(isAuthenticated);
  authRef.current = isAuthenticated;
  // Set once setSession has resolved, before React re-renders with the new
  // isAuthenticated, so a second quick call doesn't mint another user.
  const sessionReady = useRef(false);
  // Kept after success (cleared on error or sign-out) for the same reason.
  const pending = useRef<Promise<void> | null>(null);
  const wasAuthenticated = useRef(false);

  useEffect(() => {
    if (isAuthenticated) {
      wasAuthenticated.current = true;
    } else if (wasAuthenticated.current) {
      // Signed out: the next save starts a fresh session.
      wasAuthenticated.current = false;
      sessionReady.current = false;
      pending.current = null;
    }
  }, [isAuthenticated]);

  return useCallback(async () => {
    // A returning visitor's session reads as signed out until auth hydrates.
    await hydrated();
    if (authRef.current || sessionReady.current) return;
    if (pending.current === null) {
      pending.current = (async () => {
        // A session may still live in the httpOnly cookie (local storage
        // cleared, first render without a token): reuse it rather than
        // cutting the visitor off from their builds.
        const recovered = await recoverCookieSession();
        if (recovered !== null) {
          await setSession(recovered);
        } else {
          // Same wire format the method hooks use: a ConvexHttpClient aimed at
          // the proxy, which keeps the refresh token in an httpOnly cookie and
          // returns an access-only bundle.
          const proxy = new ConvexHttpClient(`${SIGN_IN_ROUTE}?path=`, {
            skipConvexDeploymentUrlCheck: true,
          });
          const result = (await proxy.mutation(api.auth.signInAnonymously, {})) as unknown as SlimSignIn;
          await setSession(result.tokens);
        }
        sessionReady.current = true;
      })().catch((error: unknown) => {
        pending.current = null;
        throw error;
      });
    }
    await pending.current;
  }, [hydrated, setSession]);
}

// ---------------------------------------------------------------------------
// Sign up / sign in with carry-over
// ---------------------------------------------------------------------------

type ClientError =
  | { status: "error"; userError: { error: "INVALID_EMAIL" } }
  | { status: "error"; userError: { error: "RATE_LIMITED"; retryAfterMs: number } }
  | { status: "error"; userError: { error: "NETWORK_ERROR" } };

type MethodResult = { status: "complete" } | { status: "error"; userError: { error: string; cause?: unknown } };

/**
 * Turn a thrown call (folded into `OTHER_ERROR` by the method hooks) into an
 * error the form can explain: the sign-up throttle in convex/auth.ts throws a
 * `RATE_LIMITED` ConvexError, and a failed fetch means the network.
 */
export function explainThrown<R extends MethodResult>(result: R): R | ClientError {
  if (result.status !== "error" || result.userError.error !== "OTHER_ERROR") return result;
  const cause = result.userError.cause;
  if (convexErrorCode(cause) === "RATE_LIMITED") {
    const data: unknown = (cause as ConvexError<Record<string, never>>).data;
    const ms = typeof data === "object" && data !== null && "retryAfterMs" in data ? data.retryAfterMs : null;
    const retryAfterMs = typeof ms === "number" ? ms : 60_000;
    return { status: "error", userError: { error: "RATE_LIMITED", retryAfterMs } };
  }
  if (cause instanceof TypeError || (typeof navigator !== "undefined" && navigator.onLine === false)) {
    return { status: "error", userError: { error: "NETWORK_ERROR" } };
  }
  return result;
}

/**
 * `signUp(email, password)` and `signIn(email, password)`. The result is the
 * method hook's result (check `status`, map `userError.error` to a message),
 * plus `INVALID_EMAIL` from the client-side check. On success the anonymous
 * visitor's builds, votes and comments carry over (see AccountSync).
 */
export function useAccountAuth() {
  const { signUp: rawSignUp, pending: signUpPending } = useSignUpWithUsernamePassword(api.auth);
  const { signIn: rawSignIn, pending: signInPending } = useSignInWithUsernamePassword(api.auth);
  const authClient = useContext(AuthClientContext);
  const prepareUpgrade = useMutation(api.users.prepareUpgrade);
  const { isAuthenticated } = useConvexAuth();
  const hydrated = useAuthHydrated();
  const authRef = useRef(isAuthenticated);
  authRef.current = isAuthenticated;

  const prepare = useCallback(async () => {
    await hydrated();
    if (!authRef.current) return null;
    try {
      const ticket = await prepareUpgrade({});
      if (ticket !== null) writeTicket(ticket);
      return ticket;
    } catch {
      // Nothing to carry over (or a merged session): sign in anyway.
      return null;
    }
  }, [hydrated, prepareUpgrade]);

  /**
   * Run a method call that may replace the session. Over an existing
   * (anonymous) session the token changes but `isAuthenticated` stays true,
   * and `ConvexProviderWithAuth` only re-reads the token when its auth state
   * changes, so the websocket kept the anonymous identity until its next
   * scheduled refresh (up to ~50s with 60s access tokens): the form sat on
   * "Creating account…" all that time. `withSignInPending` reports loading
   * for the call, which makes the provider re-authenticate with the new token
   * as soon as it lands.
   */
  const swapSession = useCallback(
    async <R,>(run: () => Promise<R>): Promise<R> =>
      authRef.current && authClient !== undefined ? await authClient.withSignInPending(run) : await run(),
    [authClient],
  );

  const signUp = useCallback(
    async (email: string, password: string) => {
      const username = email.trim().toLowerCase();
      if (!isEmail(username)) return { status: "error", userError: { error: "INVALID_EMAIL" } } as ClientError;
      const ticket = await prepare();
      const result = explainThrown(await swapSession(() => rawSignUp({ username, password })));
      if (result.status !== "complete" && ticket !== null) writeTicket(null);
      return result;
    },
    [prepare, rawSignUp, swapSession],
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      const username = email.trim().toLowerCase();
      if (!isEmail(username)) return { status: "error", userError: { error: "INVALID_EMAIL" } } as ClientError;
      const ticket = await prepare();
      const result = explainThrown(await swapSession(() => rawSignIn({ username, password })));
      if (result.status !== "complete" && ticket !== null) writeTicket(null);
      return result;
    },
    [prepare, rawSignIn, swapSession],
  );

  return { signUp, signIn, pending: signUpPending || signInPending };
}

// ---------------------------------------------------------------------------
// AccountSync
// ---------------------------------------------------------------------------

/**
 * Mount once inside the Convex provider. Runs when the viewer changes:
 * - merged anonymous session (left open after signing up elsewhere): sign out;
 * - account session with a saved ticket: claim it (after sign-in, or on the
 *   next load if the tab reloaded first);
 * - account without a display name: set the default from the email.
 */
export function AccountSync() {
  const { isAuthenticated } = useConvexAuth();
  const viewer = useQuery(api.users.viewer, isAuthenticated ? {} : "skip");
  const claimUpgrade = useMutation(api.users.claimUpgrade);
  const ensureProfile = useMutation(api.users.ensureProfile);
  const { signOut } = useAuthActions();
  const busy = useRef(false);
  const tried = useRef(new Set<string>());

  useEffect(() => {
    if (viewer === undefined || viewer === null || busy.current) return;
    if (viewer.merged) {
      busy.current = true;
      void signOut().finally(() => {
        busy.current = false;
      });
      return;
    }
    if (viewer.isAnonymous) return;
    const ticket = currentTicket();
    const claim = ticket !== null && !tried.current.has(ticket) ? ticket : null;
    const profile = viewer.displayName === null && !tried.current.has(`profile:${viewer.id}`);
    if (claim === null && !profile) return;
    busy.current = true;
    void (async () => {
      try {
        if (claim !== null) {
          tried.current.add(claim);
          // Expired or already-used tickets return zeros; either way it's done.
          await claimUpgrade({ ticket: claim });
          writeTicket(null);
        }
        if (profile) {
          tried.current.add(`profile:${viewer.id}`);
          await ensureProfile({});
        }
      } catch (error) {
        console.error("Account sync failed", error);
      } finally {
        busy.current = false;
      }
    })();
  }, [viewer, claimUpgrade, ensureProfile, signOut]);

  return null;
}
