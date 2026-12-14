import { defineApp } from "convex/server";
import auth from "@convex-dev/auth/convex.config.js";
import authPassword from "@convex-dev/auth/components/password/convex.config.js";
import authUsername from "@convex-dev/auth/components/username/convex.config.js";
import rateLimiter from "@convex-dev/rate-limiter/convex.config.js";
import authAnonymous from "./components/authAnonymous/convex.config";

const app = defineApp();

// Convex Auth v2 core (sessions, JWT minting) and the username + password
// method. Accounts use the email address as the username; see convex/auth.ts.
app.use(auth);
app.use(authPassword);
app.use(authUsername);
// Sign-up throttle (convex/auth.ts). The password component mounts its own
// limiter for failed sign-ins per account.
app.use(rateLimiter);
// Local stand-in for Convex Auth's (not yet public) anonymous component.
app.use(authAnonymous);

export default app;
