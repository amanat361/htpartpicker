/**
 * Next.js helpers for Convex Auth: the proxy (refreshes the session before
 * each page request) and the Server Component token accessors. They read
 * cookies, so call them only inside a narrow <Suspense> boundary.
 *
 * `ConvexAuthNextjsServerProvider` is deliberately not used in the root
 * layout: it reads cookies and would make every route dynamic. The layout
 * renders the client-only ConvexClientProvider (lib/auth/provider.tsx).
 */
import { setupConvexAuthNextjs } from "@convex-dev/auth/ssr/nextjs";
import { api } from "@/convex/_generated/api";

export const {
  convexAuthNextjsProxy,
  nextjsProxyRedirect,
  convexAuthNextjsAccessToken,
  isAuthenticatedNextjs,
  ConvexAuthNextjsServerProvider,
} = setupConvexAuthNextjs({
  convexUrl: process.env.NEXT_PUBLIC_CONVEX_URL!,
  refreshSession: api.auth.refreshSession,
  isAuthenticated: api.auth.isAuthenticated,
});
