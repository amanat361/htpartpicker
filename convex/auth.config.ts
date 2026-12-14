import type { AuthConfig } from "convex/server";
import { convexAuthProvider } from "@convex-dev/auth/server";

// Convex Auth v2: the deployment signs access tokens with its own key, so
// there is no JWT_PRIVATE_KEY / JWKS to configure.
export default {
  providers: [convexAuthProvider()],
} satisfies AuthConfig;
