import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";

// Google's callback is served by its component (convex/convex.config.ts).
const http = httpRouter();

http.route({
  path: "/health",
  method: "GET",
  handler: httpAction(async () => new Response("ok", { status: 200 })),
});

export default http;
