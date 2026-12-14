"use client";
/**
 * Client helpers for the anonymous-first flow.
 *
 * - `useEnsureSession()` returns `ensureSession()`: call it right before the
 *   first write (create build, add to build). Signs the visitor in
 *   anonymously through the /auth/signin proxy if they have no session.
 * - Carry-over on sign-up/sign-in: call `api.users.prepareUpgrade` while
 *   still anonymous, sign in with the username/password hooks (username =
 *   email), then call `api.users.claimUpgrade({ ticket })`.
 */
import { useAuthActions } from "@convex-dev/auth/react";
import { ConvexHttpClient } from "convex/browser";
import { useConvexAuth } from "convex/react";
import { useCallback, useRef } from "react";
import { api } from "@/convex/_generated/api";

type SlimSignIn = { status: "complete"; tokens: { accessToken: string; userId: string } };

export function useEnsureSession(signInRoute = "/auth/signin") {
  const { isAuthenticated } = useConvexAuth();
  const { setSession } = useAuthActions();
  const pending = useRef<Promise<void> | null>(null);

  return useCallback(async () => {
    if (isAuthenticated) return;
    if (pending.current === null) {
      pending.current = (async () => {
        // Same wire format the method hooks use: a ConvexHttpClient aimed at
        // the proxy, which keeps the refresh token in an httpOnly cookie and
        // returns an access-only bundle.
        const proxy = new ConvexHttpClient(`${signInRoute}?path=`, {
          skipConvexDeploymentUrlCheck: true,
        });
        const result = (await proxy.mutation(api.auth.signInAnonymously, {})) as unknown as SlimSignIn;
        await setSession(result.tokens);
      })().finally(() => {
        pending.current = null;
      });
    }
    await pending.current;
  }, [isAuthenticated, setSession, signInRoute]);
}
