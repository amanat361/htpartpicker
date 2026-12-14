/**
 * Anonymous sign-in component.
 *
 * Mirrors `@convex-dev/auth`'s own anonymous component, which ships in the
 * package but is marked internal ("not public until the anonymous sign-in
 * method is ready") and is not exported. When it becomes public, replace this
 * folder with `@convex-dev/auth/components/anonymous/convex.config.js` and
 * `setupAnonymous` (see convex/auth.ts).
 */
import { defineComponent } from "convex/server";

const component = defineComponent("authAnonymous");

export default component;
