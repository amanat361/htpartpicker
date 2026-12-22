"use client";
/**
 * Client helpers for the anonymous-first flow.
 *
 * - `useEnsureSession()` returns `ensureSession()`: call it right before the
 *   first write (create build, add to build). It waits for auth to hydrate,
 *   recovers a cookie session if the browser has one, and only then signs
 *   the visitor in anonymously through the /auth/signin proxy.
 * - `useAccountAuth()` is the only way the UI signs in to an account, with
 *   Google or an emailed code. It prepares the carry-over ticket while still
 *   anonymous (saved to sessionStorage, which survives the trip to Google),
 *   then signs in.
 * - `<AccountSync />` (mounted once in app/providers.tsx) finishes the
 *   carry-over once the account session is live, retries it on the next load
 *   if the tab reloaded in between, and signs out anonymous sessions whose data
 *   moved to an account.
 */
import { REFRESH_TOKEN_STORAGE_KEY, runWithMutex } from "@convex-dev/auth/browser";
import { useAuthActions } from "@convex-dev/auth/react";
import { useSignInWithGoogle } from "@convex-dev/auth/methods/google/react";
import { ConvexHttpClient } from "convex/browser";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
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

/**
 * Same wire format the package's hooks use: a ConvexHttpClient aimed at our
 * proxy route, which keeps the refresh token in an httpOnly cookie and returns
 * an access-only bundle.
 */
function signInProxy(): ConvexHttpClient {
  return new ConvexHttpClient(`${SIGN_IN_ROUTE}?path=`, { skipConvexDeploymentUrlCheck: true });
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
          const result = (await signInProxy().mutation(api.auth.signInAnonymously, {})) as unknown as SlimSignIn;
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
// Sign in with carry-over
// ---------------------------------------------------------------------------

/** What the browser keeps while someone fetches their code from their inbox. */
export type PendingCode = { email: string; browserSecret: string; expiresAt: number };

const PENDING_KEY = "ht-email-code";

/**
 * Kept in localStorage so the emailed link, which opens a new tab, and a page
 * the phone reloaded while the mail app was open can both finish the sign-in.
 */
export function readPendingCode(): PendingCode | null {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (raw === null) return null;
    const p = JSON.parse(raw) as Partial<PendingCode>;
    if (typeof p.email !== "string" || typeof p.browserSecret !== "string" || typeof p.expiresAt !== "number") return null;
    return p.expiresAt > Date.now() ? (p as PendingCode) : null;
  } catch {
    return null;
  }
}

export function writePendingCode(pending: PendingCode | null) {
  try {
    if (pending === null) localStorage.removeItem(PENDING_KEY);
    else localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
  } catch {
    // Storage blocked: typing the code on this page still works.
  }
}

export type EmailCodeError = "WRONG_CODE" | "EXPIRED" | "TOO_MANY_TRIES";
type SlimEmailResult = SlimSignIn | { status: "error"; userError: { error: EmailCodeError } };

/** The key AuthClient refreshes under. `storage` is internal to the package but there at run time. */
function refreshLockKey(client: object): string {
  const { storage } = client as { storage: { key(name: string): string } };
  return storage.key(REFRESH_TOKEN_STORAGE_KEY);
}

/**
 * Sign in to an account. Either way the anonymous visitor's builds, votes and
 * comments carry over (see AccountSync). Calls throw on network failure.
 *
 * - `startGoogle(returnTo)` leaves for Google, which sends people back to
 *   `returnTo` on this site. The package finishes the sign-in on that page;
 *   failures there show up in its `useOauth().flowError`.
 * - `submitCode(pending, code)` resolves to null once signed in, else to why
 *   the code was refused.
 */
export function useAccountAuth() {
  const { signIn: googleSignIn } = useSignInWithGoogle(api.auth);
  const { setSession } = useAuthActions();
  const authClient = useContext(AuthClientContext);
  if (authClient === undefined) throw new Error("useAccountAuth needs ConvexClientProvider above it.");
  const prepareUpgrade = useMutation(api.users.prepareUpgrade);
  const { isAuthenticated } = useConvexAuth();
  const hydrated = useAuthHydrated();
  const authRef = useRef(isAuthenticated);
  authRef.current = isAuthenticated;

  const prepare = useCallback(async () => {
    await hydrated();
    if (!authRef.current) return;
    try {
      const ticket = await prepareUpgrade({});
      if (ticket !== null) writeTicket(ticket);
    } catch {
      // Nothing to carry over (or a merged session): sign in anyway.
    }
  }, [hydrated, prepareUpgrade]);

  const startGoogle = useCallback(
    async (returnTo: string) => {
      await prepare();
      const result = await googleSignIn({ redirectTo: new URL(returnTo, window.location.origin).toString() });
      if (result.status === "error") throw result.userError.cause;
    },
    [prepare, googleSignIn],
  );

  const submitCode = useCallback(
    async (pending: PendingCode, code: string): Promise<EmailCodeError | null> => {
      await prepare();
      const run = async () => {
        const result = (await signInProxy().mutation(api.auth.signInWithEmailCode, {
          browserSecret: pending.browserSecret,
          code,
        })) as unknown as SlimEmailResult;
        if (result.status === "error") return result.userError.error;
        await setSession(result.tokens);
        return null;
      };
      // Take the lock the client refreshes tokens under (in every tab). Without
      // it, a refresh of the anonymous session that is still in flight can land
      // after the sign-in and put the anonymous session back, cookie included.
      const locked = () => runWithMutex(refreshLockKey(authClient), run);
      // Over an anonymous session the token changes but `isAuthenticated` stays
      // true, and ConvexProviderWithAuth only re-reads the token when its auth
      // state changes, so the socket would keep the anonymous identity until its
      // next refresh (up to ~50s). `withSignInPending` reports loading for the
      // call, which makes it re-authenticate as soon as the new token lands.
      const error = authRef.current ? await authClient.withSignInPending(locked) : await locked();
      if (error === null) writePendingCode(null);
      return error;
    },
    [prepare, setSession, authClient],
  );

  return { startGoogle, submitCode };
}

// ---------------------------------------------------------------------------
// AccountSync
// ---------------------------------------------------------------------------

/**
 * Mount once inside the Convex provider. Runs when the viewer changes:
 * - merged anonymous session (left open after signing up elsewhere): sign out;
 * - account session with a saved ticket: claim it (after sign-in, or on the
 *   next load if the tab reloaded first).
 */
export function AccountSync() {
  const { isAuthenticated } = useConvexAuth();
  const viewer = useQuery(api.users.viewer, isAuthenticated ? {} : "skip");
  const claimUpgrade = useMutation(api.users.claimUpgrade);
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
    if (ticket === null || tried.current.has(ticket)) return;
    busy.current = true;
    tried.current.add(ticket);
    // Expired or already-used tickets return zeros; either way it's done.
    void claimUpgrade({ ticket })
      .then(() => writeTicket(null))
      .catch((error: unknown) => console.error("Account sync failed", error))
      .finally(() => {
        busy.current = false;
      });
  }, [viewer, claimUpgrade, signOut]);

  return null;
}
