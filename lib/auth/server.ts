/**
 * Convex Auth route handlers (sign-in proxy, refresh, sign-out), mounted
 * under app/auth/. Server only.
 */
import { setupConvexAuthServer } from "@convex-dev/auth/ssr";
import { api } from "@/convex/_generated/api";

export const auth = setupConvexAuthServer({
  convexUrl: process.env.NEXT_PUBLIC_CONVEX_URL!,
  refreshSession: api.auth.refreshSession,
  signOut: api.auth.signOut,
  // Every function that creates a session. The sign-in route refuses others.
  signIn: [
    api.auth.signInAnonymously,
    api.auth.signUpWithUsernamePassword,
    api.auth.signInWithUsernamePassword,
  ],
  cookieOptions: { secure: process.env.NODE_ENV === "production" },
});
