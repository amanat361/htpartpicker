/**
 * Emailed sign-in codes: makes them, checks them, throws them away.
 *
 * A code is 6 digits and only works together with the secret its request
 * returned to the browser, so a code read over someone's shoulder, or a link
 * opened by a mail scanner, signs nobody in. See convex/auth.ts for the
 * method built on it and why it isn't the package's magic link.
 */
import { defineComponent } from "convex/server";

const component = defineComponent("authEmailCode");

export default component;
