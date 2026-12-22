import { defineApp } from "convex/server";
import { v } from "convex/values";
import auth from "@convex-dev/auth/convex.config.js";
import authGoogle from "@convex-dev/auth/components/google/convex.config.js";
import authUsername from "@convex-dev/auth/components/username/convex.config.js";
import rateLimiter from "@convex-dev/rate-limiter/convex.config.js";
import authAnonymous from "./components/authAnonymous/convex.config";
import authEmailCode from "./components/authEmailCode/convex.config";

const app = defineApp({
  env: {
    /** Where the site runs, no trailing slash. Google and emailed links return here. */
    SITE_URL: v.string(),
    AUTH_GOOGLE_CLIENT_ID: v.string(),
    AUTH_GOOGLE_CLIENT_SECRET: v.string(),
    /** Sending-only key, limited to htpartpicker.com. */
    RESEND_API_KEY: v.string(),
  },
});

// Convex Auth v2 core (sessions, JWT minting); see convex/auth.ts.
app.use(auth);
// Google sends people back to <deployment>.convex.site/oauth/google/callback.
app.use(authGoogle, {
  httpPrefix: "/oauth/google",
  env: {
    CLIENT_ID: app.env.AUTH_GOOGLE_CLIENT_ID,
    CLIENT_SECRET: app.env.AUTH_GOOGLE_CLIENT_SECRET,
  },
});
app.use(authEmailCode);
// Local stand-in for Convex Auth's (not yet public) anonymous component.
app.use(authAnonymous);
// Read once by users.migrateUsernames, then removed.
app.use(authUsername);
// Limits on sign-in emails (convex/auth.ts).
app.use(rateLimiter);

export default app;
