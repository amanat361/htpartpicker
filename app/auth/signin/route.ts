import { auth } from "@/lib/auth/server";

// Sign-in proxy: forwards allowlisted sign-in mutations to Convex and moves
// the refresh token into an httpOnly cookie.
export const POST = auth.convexProxyHandler;
