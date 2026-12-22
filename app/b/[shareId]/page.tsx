import type { Metadata } from 'next'
import { fetchQuery } from 'convex/nextjs'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { api } from '@/convex/_generated/api'
import { CommunityBuild } from '@/components/community/community-build'

/** Title and summary of a published build, checked on each request. Null for unlisted or missing builds. */
async function publicSummary(shareId: string): Promise<{ title: string; description: string | null } | null> {
  await connection() // outside the try: Next stops the prerender here by throwing
  try {
    const build = await fetchQuery(api.community.getPublic, { shareId })
    if (!build) return null
    return { title: build.title, description: build.description }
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
    // The share image is ./opengraph-image.tsx (title, layout, total and parts).
    openGraph: { type: 'article', title: build.title, description, url: `/b/${shareId}` },
    twitter: { card: 'summary_large_image', title: build.title, description },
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
