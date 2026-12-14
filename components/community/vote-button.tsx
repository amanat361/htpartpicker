'use client'

/**
 * Upvote a published build. Optimistic: the count and state flip at once and roll back if the
 * server refuses. Voting needs a real account; everyone else gets a link to sign in. Owners see
 * the count without a button.
 */
import { useMutation } from 'convex/react'
import { ArrowBigUp } from 'lucide-react'
import NextLink from 'next/link'
import { usePathname } from 'next/navigation'
import { errorMessage, showBuildToast } from '@/components/build/build-toast'
import { Tooltip } from '@/components/ui/tooltip'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { cn } from '@/lib/ui/cn'
import { signInHref } from './publish-dialog'

const base =
  'inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm/5 font-medium tabular-nums shadow-card transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

export function VoteButton({
  buildId,
  shareId,
  voted,
  count,
  viewer,
  canVoteAt,
  isOwner,
  className,
}: {
  buildId: Id<'builds'>
  shareId: string
  voted: boolean
  count: number
  viewer: 'signed-out' | 'anonymous' | 'account'
  /** When this account may cast a vote (new accounts wait a day). */
  canVoteAt?: number | null
  isOwner: boolean
  className?: string
}) {
  const path = usePathname()
  const toggle = useMutation(api.community.toggleVote).withOptimisticUpdate((store) => {
    const current = store.getQuery(api.community.getPublic, { shareId })
    if (!current) return
    const next = !current.viewerVoted
    store.setQuery(api.community.getPublic, { shareId }, {
      ...current,
      viewerVoted: next,
      voteCount: Math.max(0, current.voteCount + (next ? 1 : -1)),
    })
  })
  const label = `${count} ${count === 1 ? 'vote' : 'votes'}`

  if (isOwner) {
    return (
      <Tooltip content="Votes on your build">
        <span tabIndex={0} aria-label={label} className={cn(base, 'border-border bg-panel text-fg-muted', className)}>
          <ArrowBigUp aria-hidden="true" className="size-4.5 text-fg-subtle" strokeWidth={1.75} />
          {count}
        </span>
      </Tooltip>
    )
  }

  // A day-old account rule: say so up front instead of a button that bounces. A vote already
  // cast can always be taken back, so that case keeps the button.
  const waitUntil = viewer === 'account' && !voted && canVoteAt != null && canVoteAt > Date.now() ? canVoteAt : null
  if (waitUntil !== null) {
    const when = new Date(waitUntil).toLocaleString('en-US', { weekday: 'long', hour: 'numeric', minute: '2-digit' })
    return (
      <Tooltip content={`New accounts can vote a day after sign-up, from ${when}`}>
        <span tabIndex={0} aria-label={`${label}. You can vote from ${when}`} className={cn(base, 'border-border bg-panel text-fg-muted', className)}>
          <ArrowBigUp aria-hidden="true" className="size-4.5 text-fg-subtle" strokeWidth={1.75} />
          {count}
        </span>
      </Tooltip>
    )
  }

  if (viewer !== 'account') {
    return (
      <Tooltip content="Sign in to vote">
        <NextLink
          href={signInHref(path)}
          aria-label={`${label}. Sign in to vote`}
          className={cn(base, 'border-border-strong bg-panel text-fg hover:border-fg/25', className)}
        >
          <ArrowBigUp aria-hidden="true" className="size-4.5 text-fg-subtle" strokeWidth={1.75} />
          {count}
        </NextLink>
      </Tooltip>
    )
  }

  return (
    <Tooltip content={voted ? 'Remove your vote' : 'Upvote this build'}>
      <button
        type="button"
        aria-pressed={voted}
        aria-label={`Upvote. ${label}`}
        onClick={() => {
          toggle({ buildId }).catch((e: unknown) => showBuildToast({ message: errorMessage(e, 'Your vote didn’t count. Try again.'), tone: 'err' }))
        }}
        className={cn(
          base,
          voted
            ? 'border-accent/45 bg-accent-soft text-accent-ink'
            : 'border-border-strong bg-panel text-fg hover:border-fg/25'
        )}
      >
        <ArrowBigUp
          aria-hidden="true"
          className={cn('size-4.5 transition-transform duration-150', voted ? 'fill-current text-accent-ink' : 'text-fg-subtle')}
          strokeWidth={1.75}
        />
        {count}
      </button>
    </Tooltip>
  )
}
