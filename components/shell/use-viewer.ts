'use client'

import { useConvexAuth, useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'

/**
 * Who is looking at the page, for the account menu.
 *
 * - signed-out: no session yet. Visitors get a silent anonymous session the first time they save.
 * - anonymous: an anonymous Convex Auth session. Builds are kept; signing in carries them over.
 * - user: signed in with Google or an emailed code.
 */
export type Viewer =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'anonymous' }
  | { status: 'user'; name: string | null; email: string | null; avatarUrl: string | null }

export function useViewer(): Viewer {
  const { isLoading, isAuthenticated } = useConvexAuth()
  const profile = useQuery(api.users.viewer, isAuthenticated ? {} : 'skip')
  if (isLoading) return { status: 'loading' }
  if (!isAuthenticated) return { status: 'signed-out' }
  if (profile === undefined) return { status: 'loading' }
  // null: the session's user row is gone. merged: AccountSync is signing it out.
  if (profile === null || profile.isAnonymous || profile.merged) return { status: 'anonymous' }
  return { status: 'user', name: profile.displayName, email: profile.email, avatarUrl: profile.avatarUrl }
}

export function initialsFor(name: string | null, email: string | null): string {
  const source = (name ?? email ?? '').trim()
  if (!source) return '?'
  const parts = source.split(/[\s@._-]+/).filter(Boolean)
  const letters = parts.length > 1 ? parts[0]![0]! + parts[1]![0]! : source.slice(0, 2)
  return letters.toUpperCase()
}
