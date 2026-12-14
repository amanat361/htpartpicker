/**
 * Next.js 16 proxy (formerly middleware). Refreshes the Convex Auth session
 * before page requests so Server Components see a current access token.
 * The site is anonymous-first, so nothing is redirected here; role checks
 * for /admin happen in the page and in Convex functions.
 */
import { convexAuthNextjsProxy } from "@/lib/convexAuth";

export default convexAuthNextjsProxy();

export const config = {
  // Everything except the /auth handlers (they own their cookies), Next
  // internals and static files.
  matcher: ["/((?!auth(?:/|$)|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml)$).*)"],
};
