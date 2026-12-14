'use client'

/**
 * Comments on a published build, newest first. People with an account can post and delete their
 * own; everyone else sees a sign-in prompt where the box would be.
 */
import { useMutation, usePaginatedQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { LogIn, MessageSquare, Trash2 } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Alert, AlertActions, AlertDescription, AlertTitle } from '@/components/catalyst/alert'
import { Badge } from '@/components/catalyst/badge'
import { Button } from '@/components/catalyst/button'
import { Textarea } from '@/components/catalyst/textarea'
import { errorMessage, showBuildToast } from '@/components/build/build-toast'
import { IconButton } from '@/components/build/parts'
import { Skeleton, LoadingRegion } from '@/components/ui/skeleton'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { cn } from '@/lib/ui/cn'
import { fullDate, humanTime, initials } from './model'
import { signInHref } from './publish-dialog'
import { StaffBadge } from './staff-badge'

const MAX = 2000
const PAGE = 20

export function Comments({
  buildId,
  count,
  viewer,
}: {
  buildId: Id<'builds'>
  count: number
  viewer: 'signed-out' | 'anonymous' | 'account'
}) {
  const { results, status, loadMore } = usePaginatedQuery(api.community.listComments, { buildId }, { initialNumItems: PAGE })
  const now = useNow()

  return (
    <section aria-labelledby="comments-heading" className="scroll-mt-24" id="comments">
      <h2 id="comments-heading" className="flex items-baseline gap-2 text-lg/7 font-semibold tracking-[-0.01em] text-fg">
        Comments
        <span className="text-sm/6 font-normal text-fg-subtle tabular-nums">{count}</span>
      </h2>
      <div className="mt-4 max-w-3xl">
        {viewer === 'account' ? <CommentForm buildId={buildId} /> : <SignInToComment />}

        <div className="mt-6">
          {status === 'LoadingFirstPage' ? (
            <LoadingRegion label="Loading comments">
              {[0, 1].map((i) => (
                <div key={i} className="flex gap-3 border-t border-border py-4">
                  <Skeleton className="size-8 shrink-0 rounded-full" />
                  <div className="flex-1">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="mt-2 h-3.5 w-4/5" />
                  </div>
                </div>
              ))}
            </LoadingRegion>
          ) : results.length === 0 ? (
            <p className="flex items-center gap-2.5 border-t border-border py-6 text-sm/6 text-fg-muted">
              <MessageSquare aria-hidden="true" className="size-4 shrink-0 text-fg-subtle" strokeWidth={1.75} />
              No comments yet.
            </p>
          ) : (
            <ol className="divide-y divide-border border-t border-border">
              {results.map((c) => (
                <CommentRow key={c._id} comment={c} now={now} />
              ))}
            </ol>
          )}
          {(status === 'CanLoadMore' || status === 'LoadingMore') && (
            <div className="mt-4">
              <Button outline onClick={() => loadMore(PAGE)} disabled={status === 'LoadingMore'}>
                {status === 'LoadingMore' ? 'Loading' : 'Show older comments'}
              </Button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

/** Re-render relative times every minute. */
function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(t)
  }, [])
  return now
}

type Comment = FunctionReturnType<typeof api.community.listComments>['page'][number]

function CommentRow({ comment, now }: { comment: Comment; now: number }) {
  const remove = useMutation(api.community.deleteComment)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)

  async function doRemove() {
    setConfirm(false)
    setBusy(true)
    try {
      await remove({ commentId: comment._id })
      showBuildToast({ message: 'Comment deleted' })
    } catch (e) {
      setBusy(false)
      showBuildToast({ message: errorMessage(e, 'Couldn’t delete the comment. Try again.'), tone: 'err' })
    }
  }

  return (
    <li className={cn('group flex gap-3 py-4 transition-opacity', busy && 'opacity-50')}>
      <span
        aria-hidden="true"
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-raised text-[11px] font-semibold text-fg-muted ring-1 ring-border-strong"
      >
        {initials(comment.author.name)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 text-sm/5">
            <span className="truncate font-medium text-fg">{comment.author.name}</span>
            {comment.author.isStaff ? (
              <StaffBadge label="Staff" />
            ) : (
              comment.isBuilder && <Badge color="neutral">Builder</Badge>
            )}
            <time
              dateTime={new Date(comment.createdAt).toISOString()}
              title={fullDate(comment.createdAt)}
              className="text-fg-subtle tabular-nums"
            >
              {humanTime(comment.createdAt, now)}
            </time>
          </p>
          {comment.isMine && (
            <IconButton label="Delete comment" tone="danger" onClick={() => setConfirm(true)} className="size-7 shrink-0">
              <Trash2 />
            </IconButton>
          )}
        </div>
        <p className="mt-1 text-sm/6 break-words whitespace-pre-wrap text-fg-muted">{comment.body}</p>
      </div>
      <Alert open={confirm} onClose={() => setConfirm(false)}>
        <AlertTitle>Delete this comment?</AlertTitle>
        <AlertDescription>It&rsquo;s removed for everyone. This can&rsquo;t be undone.</AlertDescription>
        <AlertActions>
          <Button plain onClick={() => setConfirm(false)}>
            Cancel
          </Button>
          <Button color="err" onClick={() => void doRemove()}>
            Delete comment
          </Button>
        </AlertActions>
      </Alert>
    </li>
  )
}

function CommentForm({ buildId }: { buildId: Id<'builds'> }) {
  const add = useMutation(api.community.addComment)
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const length = body.trim().length
  const over = length > MAX

  async function submit(e?: React.FormEvent) {
    e?.preventDefault()
    if (length === 0 || over || busy) return
    setBusy(true)
    setError(null)
    try {
      await add({ buildId, body })
      setBody('')
    } catch (err) {
      setError(errorMessage(err, 'Your comment didn’t post. Try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)}>
      <label htmlFor="comment-body" className="sr-only">
        Add a comment
      </label>
      <Textarea
        id="comment-body"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void submit()
        }}
        rows={3}
        invalid={over}
        placeholder="Ask about the room, a part, or how it sounds"
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className={cn('text-xs/5 tabular-nums', over ? 'text-err' : 'text-fg-subtle')}>
          {error ? <span role="alert" className="text-err">{error}</span> : length > MAX * 0.8 ? `${length.toLocaleString('en-US')} / ${MAX.toLocaleString('en-US')}` : null}
        </span>
        <Button type="submit" disabled={length === 0 || over || busy} className="shrink-0">
          {busy ? 'Posting' : 'Post comment'}
        </Button>
      </div>
    </form>
  )
}

function SignInToComment() {
  const path = usePathname()
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-panel px-4 py-3.5 shadow-card sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm/6 text-fg-muted">Sign in to comment and vote.</p>
      <Button outline href={signInHref(path)} className="shrink-0">
        <LogIn data-slot="icon" />
        Sign in
      </Button>
    </div>
  )
}
