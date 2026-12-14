'use client'

/** Share a build: copy the /b/<shareId> link and choose who can open it. */
import { Check, Copy, Globe, Link2, Lock } from 'lucide-react'
import { useMutation } from 'convex/react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/catalyst/button'
import { Dialog, DialogActions, DialogBody, DialogTitle } from '@/components/catalyst/dialog'
import { api } from '@/convex/_generated/api'
import type { Doc } from '@/convex/_generated/dataModel'
import { cn } from '@/lib/ui/cn'
import { errorMessage, showBuildToast } from './build-toast'

export function shareUrl(shareId: string): string {
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  return `${origin}/b/${shareId}`
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

const OPTIONS = [
  { value: 'unlisted', icon: Link2, title: 'Anyone with the link', body: 'They can view and clone it. Not listed anywhere.' },
  { value: 'private', icon: Lock, title: 'Only me', body: 'The link stops working for everyone else.' },
] as const

export function ShareDialog({
  build,
  open,
  onClose,
}: {
  build: Pick<Doc<'builds'>, '_id' | 'shareId' | 'visibility'>
  open: boolean
  onClose: () => void
}) {
  const setVisibility = useMutation(api.builds.setVisibility).withOptimisticUpdate((store, args) => {
    for (const { args: qa, value } of store.getAllQueries(api.buildView.current)) {
      if (value && value.build._id === args.id) {
        store.setQuery(api.buildView.current, qa, { ...value, build: { ...value.build, visibility: args.visibility } })
      }
    }
  })
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(t)
  }, [copied])

  const url = shareUrl(build.shareId)
  const isPublic = build.visibility === 'public'
  const isPrivate = build.visibility === 'private'

  async function copy() {
    if (await copyText(url)) setCopied(true)
    else showBuildToast({ message: 'Couldn’t copy. Select the link and copy it.', tone: 'err' })
  }

  async function choose(v: 'unlisted' | 'private') {
    if (v === build.visibility) return
    try {
      await setVisibility({ id: build._id, visibility: v })
    } catch (e) {
      showBuildToast({ message: errorMessage(e), tone: 'err' })
    }
  }

  return (
    <Dialog open={open} onClose={onClose} size="md">
      <DialogTitle>Share this build</DialogTitle>
      <DialogBody className="space-y-5">
        <div className="flex items-center gap-2">
          <input
            readOnly
            value={url}
            aria-label="Share link"
            onFocus={(e) => e.currentTarget.select()}
            className={cn(
              'h-9 min-w-0 flex-1 rounded-lg border border-border-strong bg-bg px-3 font-mono text-[0.8125rem] text-fg shadow-card focus:outline-2 focus:outline-offset-1 focus:outline-accent',
              isPrivate && 'text-fg-subtle line-through'
            )}
          />
          <Button onClick={() => void copy()} disabled={isPrivate}>
            {copied ? <Check data-slot="icon" /> : <Copy data-slot="icon" />}
            {copied ? 'Copied' : 'Copy link'}
          </Button>
        </div>

        {isPublic ? (
          <p className="flex items-start gap-3 rounded-lg bg-raised px-3 py-2.5 text-sm/5 text-fg-muted">
            <Globe aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-fg-subtle" strokeWidth={1.75} />
            <span>
              <span className="font-medium text-fg">Public.</span> Listed in community builds. Unpublish it from the
              community page to make it private.
            </span>
          </p>
        ) : (
          <fieldset>
            <legend className="text-sm/6 font-medium text-fg">Who can open the link</legend>
            <div className="mt-2 divide-y divide-border border-y border-border">
              {OPTIONS.map((o) => {
                const selected = build.visibility === o.value
                return (
                  <label
                    key={o.value}
                    className="flex cursor-pointer items-center gap-3 py-3 has-focus-visible:outline-2 has-focus-visible:outline-accent"
                  >
                    <o.icon aria-hidden="true" className="size-4 shrink-0 text-fg-subtle" strokeWidth={1.75} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm/5 font-medium text-fg">{o.title}</span>
                      <span className="block text-xs/5 text-fg-muted">{o.body}</span>
                    </span>
                    <input
                      type="radio"
                      name="visibility"
                      value={o.value}
                      checked={selected}
                      onChange={() => void choose(o.value)}
                      className="sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex size-4.5 shrink-0 items-center justify-center rounded-full border',
                        selected ? 'border-accent bg-accent' : 'border-border-strong bg-panel'
                      )}
                    >
                      {selected && <span className="size-1.5 rounded-full bg-accent-fg" />}
                    </span>
                  </label>
                )
              })}
            </div>
          </fieldset>
        )}
      </DialogBody>
      <DialogActions>
        <Button plain onClick={onClose}>
          Done
        </Button>
      </DialogActions>
    </Dialog>
  )
}
