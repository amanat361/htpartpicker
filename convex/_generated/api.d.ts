/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as account from "../account.js";
import type * as admin from "../admin.js";
import type * as auth from "../auth.js";
import type * as avatars from "../avatars.js";
import type * as buildView from "../buildView.js";
import type * as builds from "../builds.js";
import type * as catalogStats from "../catalogStats.js";
import type * as community from "../community.js";
import type * as crons from "../crons.js";
import type * as email from "../email.js";
import type * as guided from "../guided.js";
import type * as http from "../http.js";
import type * as images from "../images.js";
import type * as lib_email from "../lib/email.js";
import type * as lib_googlePhoto from "../lib/googlePhoto.js";
import type * as lib_names from "../lib/names.js";
import type * as lib_productImage from "../lib/productImage.js";
import type * as lib_session from "../lib/session.js";
import type * as lib_signInEmail from "../lib/signInEmail.js";
import type * as products from "../products.js";
import type * as reports from "../reports.js";
import type * as seed from "../seed.js";
import type * as sitemap from "../sitemap.js";
import type * as uploads from "../uploads.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  account: typeof account;
  admin: typeof admin;
  auth: typeof auth;
  avatars: typeof avatars;
  buildView: typeof buildView;
  builds: typeof builds;
  catalogStats: typeof catalogStats;
  community: typeof community;
  crons: typeof crons;
  email: typeof email;
  guided: typeof guided;
  http: typeof http;
  images: typeof images;
  "lib/email": typeof lib_email;
  "lib/googlePhoto": typeof lib_googlePhoto;
  "lib/names": typeof lib_names;
  "lib/productImage": typeof lib_productImage;
  "lib/session": typeof lib_session;
  "lib/signInEmail": typeof lib_signInEmail;
  products: typeof products;
  reports: typeof reports;
  seed: typeof seed;
  sitemap: typeof sitemap;
  uploads: typeof uploads;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authGoogle: import("@convex-dev/auth/components/google/_generated/component.js").ComponentApi<"authGoogle">;
  authEmailCode: import("../components/authEmailCode/_generated/component.js").ComponentApi<"authEmailCode">;
  authAnonymous: import("../components/authAnonymous/_generated/component.js").ComponentApi<"authAnonymous">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
};
