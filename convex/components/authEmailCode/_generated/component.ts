/* eslint-disable */
/**
 * Generated `ComponentApi` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type { FunctionReference } from "convex/server";

/**
 * A utility for referencing a Convex component's exposed API.
 *
 * Useful when expecting a parameter like `components.myComponent`.
 * Usage:
 * ```ts
 * async function myFunction(ctx: QueryCtx, component: ComponentApi) {
 *   return ctx.runQuery(component.someFile.someQuery, { ...args });
 * }
 * ```
 */
export type ComponentApi<Name extends string | undefined = string | undefined> =
  {
    public: {
      start: FunctionReference<
        "mutation",
        "internal",
        { email: string },
        { browserSecret: string; code: string; expiresAt: number },
        Name
      >;
      verify: FunctionReference<
        "mutation",
        "internal",
        { browserSecret: string; code: string },
        | { email: string; ok: true }
        | { error: "WRONG_CODE" | "EXPIRED" | "TOO_MANY_TRIES"; ok: false },
        Name
      >;
    };
  };
