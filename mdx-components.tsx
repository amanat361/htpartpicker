import type { MDXComponents } from 'mdx/types'

/**
 * Required by @next/mdx in the App Router. Guides pass their own component map
 * (components/guides/mdx.tsx) when they render, so the global map stays empty.
 */
export function useMDXComponents(): MDXComponents {
  return {}
}
