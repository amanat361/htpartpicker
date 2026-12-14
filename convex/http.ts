import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";

// Username + password and anonymous sign-in need no HTTP routes. OAuth
// (Google, planned) will mount its callback routes here.
const http = httpRouter();

http.route({
  path: "/health",
  method: "GET",
  handler: httpAction(async () => new Response("ok", { status: 200 })),
});

export default http;
