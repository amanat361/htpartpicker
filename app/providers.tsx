'use client'

import { MotionConfig } from 'motion/react'
import { ThemeSync } from '@/components/shell/theme'

/**
 * App-wide client providers.
 *
 * Convex: with @convex-dev/auth 2.1 the client provider (ConvexAuthNextjsProvider) is rendered
 * by ConvexAuthNextjsServerProvider in app/layout.tsx, which passes it the SSR access token and
 * the isAuthenticated function name. Wrapping it again here would create a second Convex client,
 * so this file holds only the providers that are ours.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeSync />
      {children}
    </MotionConfig>
  )
}
