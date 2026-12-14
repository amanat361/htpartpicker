import type { Metadata } from 'next'
import { fetchQuery } from 'convex/nextjs'
import { cacheLife, cacheTag } from 'next/cache'
import { Suspense } from 'react'
import { api } from '@/convex/_generated/api'
import { CommunityBuild } from '@/components/community/community-build'

/** Title and summary of a published build, cached for metadata. Null for unlisted or missing builds. */
async function publicSummary(shareId: string): Promise<{ title: string; description: string | null; photo: string | null } | null> {
  'use cache'
  cacheLife('hours')
  cacheTag(`build:${shareId}`)
  try {
    const build = await fetchQuery(api.community.getPublic, { shareId })
    if (!build) return null
    return { title: build.title, description: build.description, photo: build.photos[0]?.url ?? null }
  } catch {
    return null
  }
}

export async function generateMetadata({ params }: { params: Promise<{ shareId: string }> }): Promise<Metadata> {
  const { shareId } = await params
  const build = await publicSummary(shareId)
  if (!build) {
    // Unlisted builds are reachable by link only; keep them out of search results.
    return {
      title: 'Shared build',
      description: 'A home theater build on HT Part Picker. View the parts, check compatibility and clone it.',
      robots: { index: false, follow: false },
    }
  }
  const description =
    build.description?.replace(/\s+/g, ' ').trim().slice(0, 200) ||
    'A published home theater build on HT Part Picker. See the parts, the total and what works together.'
  return {
    title: build.title,
    description,
    alternates: { canonical: `/b/${shareId}` },
    openGraph: { type: 'article', title: build.title, description, url: `/b/${shareId}`, images: build.photo ? [build.photo] : undefined },
    twitter: { card: build.photo ? 'summary_large_image' : 'summary', title: build.title, description },
  }
}

/**
 * A shared build. Published (public) builds get the community layer (photos, votes, comments);
 * everything else renders the plain shared view (components/build/shared-build.tsx).
 */
export default function Page({ params }: { params: Promise<{ shareId: string }> }) {
  return (
    <Suspense fallback={null}>
      {params.then(({ shareId }) => (
        <CommunityBuild shareId={shareId} />
      ))}
    </Suspense>
  )
}
