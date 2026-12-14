'use client'
/**
 * The Convex + Convex Auth client provider, rendered without reading cookies on the server so
 * every route keeps a static shell under Cache Components (pages prerender; only components that
 * need the session at request time opt in).
 *
 * `ConvexAuthNextjsServerProvider` would read the auth cookie to hand the client an initial
 * token, which makes the whole body dynamic. Without it the client starts from the access token
 * it stored in localStorage (the SSR-mode client keeps only the access token there; the refresh
 * token stays in the httpOnly cookie) and refreshes through /auth/refresh when that token is
 * stale. `useEnsureSession` (lib/auth/client.ts) also asks /auth/refresh for a cookie session
 * before it would mint an anonymous one, so a visitor with cleared storage keeps their identity.
 *
 * The client provider is the same component the server provider renders, but the package doesn't
 * export it as an entry point (`@convex-dev/auth/ssr/nextjs` is server-only), so it is imported
 * by file path. Pinned to @convex-dev/auth 2.1.0; re-check this import on upgrade, or switch to
 * an exported client provider once there is one.
 */
import { ConvexReactClient } from 'convex/react'
import { getFunctionName } from 'convex/server'
import type { ReactNode } from 'react'
import { ConvexAuthNextjsProvider } from '../../node_modules/@convex-dev/auth/dist/ssr/nextjs/client.js'
import { api } from '@/convex/_generated/api'

const IS_AUTHENTICATED = getFunctionName(api.auth.isAuthenticated)

// Created at module scope, not during render: the constructor draws random ids, which Cache
// Components refuses inside a prerendered render.
const convex = new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL!)

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  return (
    <ConvexAuthNextjsProvider
      client={convex}
      isAuthenticatedFunctionName={IS_AUTHENTICATED}
    >
      {children}
    </ConvexAuthNextjsProvider>
  )
}
