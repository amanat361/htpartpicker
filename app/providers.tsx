'use client'

import { MotionConfig } from 'motion/react'
import { ThemeSync } from '@/components/shell/theme'
import { AccountSync } from '@/lib/auth/client'

/**
 * App-wide client providers.
 *
 * Convex: the Convex + auth client provider is ConvexClientProvider (lib/auth/provider.tsx),
 * rendered around this in app/layout.tsx. Wrapping it again here would create a second Convex
 * client, so this file holds only the providers that are ours. AccountSync finishes the
 * anonymous-to-account carry-over and needs the Convex client, hence it lives here.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeSync />
      <AccountSync />
      {children}
    </MotionConfig>
  )
}
