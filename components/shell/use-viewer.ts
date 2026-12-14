'use client'

import { useConvexAuth } from 'convex/react'

/**
 * Who is looking at the page, for the account menu.
 *
 * - signed-out: no session yet. Visitors get a silent anonymous session the first time they save.
 * - anonymous: an anonymous Convex Auth session. Builds are kept; signing up carries them over.
 * - user: signed in with email and password.
 *
 * STUB: Convex auth state alone can't tell an anonymous session from a real account. Phase 3
 * replaces `profile` with `useQuery(api.users.viewer)` (or whatever the backend exports) returning
 * { isAnonymous, displayName, email }. Until then every session reads as anonymous, which keeps
 * Sign out hidden so nobody loses an anonymous build by accident.
 */
export type Viewer =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'anonymous' }
  | { status: 'user'; name: string | null; email: string | null }

type ViewerProfile = { isAnonymous: boolean; displayName: string | null; email: string | null }

function useViewerProfile(): ViewerProfile | null | undefined {
  return null
}

export function useViewer(): Viewer {
  const { isLoading, isAuthenticated } = useConvexAuth()
  const profile = useViewerProfile()
  if (isLoading) return { status: 'loading' }
  if (!isAuthenticated) return { status: 'signed-out' }
  if (profile === undefined) return { status: 'loading' }
  if (!profile || profile.isAnonymous) return { status: 'anonymous' }
  return { status: 'user', name: profile.displayName, email: profile.email }
}

export function initialsFor(name: string | null, email: string | null): string {
  const source = (name ?? email ?? '').trim()
  if (!source) return '?'
  const parts = source.split(/[\s@._-]+/).filter(Boolean)
  const letters = parts.length > 1 ? parts[0]![0]! + parts[1]![0]! : source.slice(0, 2)
  return letters.toUpperCase()
}
