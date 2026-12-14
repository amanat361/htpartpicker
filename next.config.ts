import createMDX from "@next/mdx";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

/**
 * Guides are MDX files in content/guides, imported by app/guides/[slug]. Plugins are named by
 * string so Turbopack can pass them to the loader (functions can't cross into Rust).
 * remark-gfm adds tables, which the guides use for rules of thumb.
 */
const withMDX = createMDX({
  options: {
    remarkPlugins: ["remark-gfm"],
  },
});

export default withMDX(nextConfig);
