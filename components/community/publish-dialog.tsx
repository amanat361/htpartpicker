'use client'

/**
 * Publish a build to /builds, or edit / unpublish a published one.
 *
 *   <PublishBuildButton buildId={build._id} />
 *
 * Drop it in the build page header. It renders nothing for builds the viewer doesn't own, reads
 * "Publish" or "Published" from the build's state, and opens <PublishDialog>. Publishing needs a
 * real account; anonymous visitors get a sign-in prompt in the dialog instead of the form (their
 * builds carry over when they sign up).
 *
 * Photos: up to 6, resized in the browser (resize-image.ts) and uploaded straight to Convex
 * storage through `uploads.generateUploadUrl` and `uploads.registerUpload`. The first photo is the gallery cover.
 */
import { useMutation, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { Globe, ImagePlus, LoaderCircle, LogIn, Star, TriangleAlert, X } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Alert, AlertActions, AlertDescription, AlertTitle } from '@/components/catalyst/alert'
import { Button } from '@/components/catalyst/button'
import { Dialog, DialogActions, DialogBody, DialogDescription, DialogTitle } from '@/components/catalyst/dialog'
import { Description, Field, Label } from '@/components/catalyst/fieldset'
import { Input } from '@/components/catalyst/input'
import { Textarea } from '@/components/catalyst/textarea'
import { BuildToastPortal, errorMessage, showBuildToast } from '@/components/build/build-toast'
import { verdictOf } from '@/components/build/compat-panel'
import { joinLines } from '@/components/build/model'
import { useCompat } from '@/components/build/use-compat'
import { Tooltip } from '@/components/ui/tooltip'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { cn } from '@/lib/ui/cn'
import { PhotoError, resizeImage } from './resize-image'

const MAX_PHOTOS = 6
const MAX_TITLE = 80
const MAX_DESCRIPTION = 2000

/** Where the sign-in and sign-up pages send people back to. */
export function signInHref(next: string, page: 'signin' | 'signup' = 'signin'): string {
  return `/${page}?next=${encodeURIComponent(next)}`
}

// ---------------------------------------------------------------------------
// Button
// ---------------------------------------------------------------------------

export function PublishBuildButton({ buildId, className }: { buildId: Id<'builds'>; className?: string }) {
  const state = useQuery(api.community.publishState, { buildId })
  const [open, setOpen] = useState(false)
  if (state === null) return null
  const published = state?.published === true
  const empty = state !== undefined && state.partCount === 0

  const button = (
    <Button outline onClick={() => setOpen(true)} disabled={state === undefined || empty} className={className}>
      <Globe data-slot="icon" />
      {/* Icon only on phones so the build actions stay on one row. */}
      <span className="max-sm:sr-only">{published ? 'Published' : 'Publish'}</span>
    </Button>
  )
  return (
    <>
      {empty ? <Tooltip content="Add parts to publish">{<span tabIndex={0}>{button}</span>}</Tooltip> : button}
      {state && <PublishDialog buildId={buildId} state={state} open={open} onClose={() => setOpen(false)} />}
      <BuildToastPortal />
    </>
  )
}

// ---------------------------------------------------------------------------
// Dialog
// ---------------------------------------------------------------------------

type State = NonNullable<FunctionReturnType<typeof api.community.publishState>>

type PhotoItem =
  | { key: string; status: 'stored'; id: Id<'_storage'>; src: string | null }
  | { key: string; status: 'uploading'; src: string }
  | { key: string; status: 'uploaded'; id: Id<'_storage'>; src: string }
  | { key: string; status: 'failed'; src: string | null; message: string }

let keySeq = 0
const nextKey = () => `p${++keySeq}`

export function PublishDialog({
  buildId,
  state,
  open,
  onClose,
}: {
  buildId: Id<'builds'>
  state: State
  open: boolean
  onClose: () => void
}) {
  // A fresh form each time the dialog opens (not when it closes, so the fade-out keeps its values).
  const [session, setSession] = useState({ open, n: 0 })
  if (open !== session.open) setSession({ open, n: open ? session.n + 1 : session.n })
  return (
    <Dialog open={open} onClose={onClose} size="xl">
      {state.viewer === 'account' ? (
        <PublishForm key={session.n} buildId={buildId} state={state} onClose={onClose} />
      ) : (
        <SignInFirst onClose={onClose} />
      )}
    </Dialog>
  )
}

function SignInFirst({ onClose }: { onClose: () => void }) {
  const path = usePathname()
  return (
    <>
      <DialogTitle>Sign in to publish</DialogTitle>
      <DialogDescription>Published builds show who made them, so they need an account. Your builds come with you.</DialogDescription>
      <DialogActions>
        <Button plain onClick={onClose}>
          Cancel
        </Button>
        <Button outline href={signInHref(path)}>
          <LogIn data-slot="icon" />
          Sign in
        </Button>
        <Button href={signInHref(path, 'signup')}>Create account</Button>
      </DialogActions>
    </>
  )
}

function PublishForm({ buildId, state, onClose }: { buildId: Id<'builds'>; state: State; onClose: () => void }) {
  const generateUploadUrl = useMutation(api.uploads.generateUploadUrl)
  const registerUpload = useMutation(api.uploads.registerUpload)
  const publish = useMutation(api.community.publish)
  const unpublish = useMutation(api.community.unpublish)

  const [title, setTitle] = useState(state.title ?? state.name)
  const [description, setDescription] = useState(state.description ?? '')
  const [photos, setPhotos] = useState<PhotoItem[]>(() =>
    state.photos.map((p) => ({ key: nextKey(), status: 'stored', id: p.id, src: p.url }))
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmUnpublish, setConfirmUnpublish] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const photosId = useId()

  // Revoke object URLs made for previews when the form goes away.
  const objectUrls = useRef<string[]>([])
  useEffect(() => () => objectUrls.current.forEach((u) => URL.revokeObjectURL(u)), [])

  const verdict = useVerdict(buildId)
  const uploading = photos.some((p) => p.status === 'uploading')
  const trimmedTitle = title.trim()
  const titleOk = trimmedTitle.length >= 3 && trimmedTitle.length <= MAX_TITLE
  const room = MAX_PHOTOS - photos.filter((p) => p.status !== 'failed').length

  async function addFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    const picked = Array.from(files).slice(0, Math.max(0, room))
    if (files.length > picked.length) {
      showBuildToast({ message: `Builds hold up to ${MAX_PHOTOS} photos. Added the first ${picked.length}.`, tone: 'err' })
    }
    const items = picked.map((file) => {
      const src = URL.createObjectURL(file)
      objectUrls.current.push(src)
      return { key: nextKey(), file, src }
    })
    setPhotos((prev) => [...prev, ...items.map(({ key, src }) => ({ key, status: 'uploading' as const, src }))])
    await Promise.all(
      items.map(async ({ key, file, src }) => {
        try {
          const blob = await resizeImage(file)
          const { uploadId, url } = await generateUploadUrl()
          const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob })
          if (!res.ok) throw new Error(`upload ${res.status}`)
          const { storageId } = (await res.json()) as { storageId: Id<'_storage'> }
          await registerUpload({ uploadId, storageId })
          setPhotos((prev) => prev.map((p) => (p.key === key ? { key, status: 'uploaded', id: storageId, src } : p)))
        } catch (e) {
          const message =
            e instanceof PhotoError ? e.message : errorMessage(e, 'Upload failed. Check your connection and try again.')
          setPhotos((prev) => prev.map((p) => (p.key === key ? { key, status: 'failed', src, message } : p)))
        }
      })
    )
  }

  function remove(key: string) {
    setPhotos((prev) => prev.filter((p) => p.key !== key))
  }

  function makeCover(key: string) {
    setPhotos((prev) => {
      const at = prev.findIndex((p) => p.key === key)
      if (at <= 0) return prev
      return [prev[at]!, ...prev.slice(0, at), ...prev.slice(at + 1)]
    })
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!titleOk || uploading || saving) return
    setSaving(true)
    setError(null)
    try {
      const photoIds = photos.flatMap((p) => (p.status === 'stored' || p.status === 'uploaded' ? [p.id] : []))
      const { shareId } = await publish({ buildId, title: trimmedTitle, description, photoIds })
      onClose()
      showBuildToast(
        state.published
          ? { message: 'Changes saved' }
          : { message: 'Published to community builds', action: { label: 'View', href: `/b/${shareId}` } }
      )
    } catch (err) {
      setError(errorMessage(err, 'That didn’t publish. Try again.'))
      setSaving(false)
    }
  }

  async function doUnpublish() {
    setConfirmUnpublish(false)
    setSaving(true)
    try {
      await unpublish({ buildId })
      onClose()
      showBuildToast({ message: 'Unpublished. The share link still works.' })
    } catch (err) {
      setError(errorMessage(err, 'That didn’t unpublish. Try again.'))
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <DialogTitle>{state.published ? 'Edit your published build' : 'Publish to community builds'}</DialogTitle>
      <DialogDescription>Anyone can view, vote on, comment on and clone it. The share link stays the same.</DialogDescription>

      <DialogBody className="space-y-6">
        <Field>
          <div data-slot="label" className="flex items-baseline justify-between gap-3">
            <Label>Title</Label>
            <Counter value={title.trim().length} max={MAX_TITLE} />
          </div>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={MAX_TITLE + 20}
            invalid={title.length > 0 && !titleOk}
            placeholder="Basement 5.1.2 with a 120 inch screen"
          />
        </Field>

        <Field>
          <div data-slot="label" className="flex items-baseline justify-between gap-3">
            <Label>Description</Label>
            <Counter value={description.trim().length} max={MAX_DESCRIPTION} />
          </div>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={5}
            invalid={description.trim().length > MAX_DESCRIPTION}
            placeholder="The room, what it's for, and what you'd change next time."
          />
        </Field>

        <div role="group" aria-labelledby={photosId}>
          <div className="flex items-baseline justify-between gap-3">
            <span id={photosId} className="text-base/6 font-medium text-fg sm:text-sm/6">
              Photos
            </span>
            <span className="text-xs/5 text-fg-subtle tabular-nums">
              {photos.filter((p) => p.status !== 'failed').length} of {MAX_PHOTOS}
            </span>
          </div>
          <Description className="mt-1">The first photo is the cover.</Description>
          <ul className="mt-3 grid grid-cols-3 gap-2">
            {photos.map((p, i) => (
              <PhotoTile key={p.key} item={p} cover={i === 0} onRemove={() => remove(p.key)} onCover={() => makeCover(p.key)} />
            ))}
            {room > 0 && (
              <li>
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-panel text-sm/5 text-fg-muted shadow-card transition-colors duration-150 hover:border-fg/25 hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <ImagePlus aria-hidden="true" className="size-5 text-fg-subtle" strokeWidth={1.75} />
                  Add photos
                </button>
              </li>
            )}
          </ul>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              void addFiles(e.target.files)
              e.target.value = ''
            }}
          />
        </div>

        {verdict && (verdict.severity === 'error' || verdict.severity === 'warning') && (
          <p className="flex items-start gap-2.5 rounded-lg bg-raised px-3 py-2.5 text-sm/5 text-fg-muted">
            <TriangleAlert
              aria-hidden="true"
              className={cn('mt-0.5 size-4 shrink-0', verdict.severity === 'error' ? 'text-err' : 'text-warn')}
              strokeWidth={2}
            />
            <span>
              <span className="font-medium text-fg">{verdict.text}.</span> They show on the published build, so mention them
              if they&rsquo;re on purpose.
            </span>
          </p>
        )}

        {error && (
          <p role="alert" className="text-sm/6 text-err">
            {error}
          </p>
        )}
      </DialogBody>

      <DialogActions>
        {state.published && (
          <Button plain onClick={() => setConfirmUnpublish(true)} disabled={saving} className="sm:mr-auto">
            Unpublish
          </Button>
        )}
        <Button plain onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={!titleOk || uploading || saving}>
          {(saving || uploading) && <LoaderCircle data-slot="icon" className="animate-spin" />}
          {uploading ? 'Uploading photos' : state.published ? 'Save changes' : 'Publish build'}
        </Button>
      </DialogActions>

      <Alert open={confirmUnpublish} onClose={() => setConfirmUnpublish(false)}>
        <AlertTitle>Unpublish this build?</AlertTitle>
        <AlertDescription>
          It leaves community builds. Votes, comments and photos are kept if you publish it again.
        </AlertDescription>
        <AlertActions>
          <Button plain onClick={() => setConfirmUnpublish(false)}>
            Cancel
          </Button>
          <Button color="err" onClick={() => void doUnpublish()}>
            Unpublish
          </Button>
        </AlertActions>
      </Alert>
    </form>
  )
}

function Counter({ value, max }: { value: number; max: number }) {
  const over = value > max
  return (
    <span className={cn('text-xs/5 tabular-nums', over ? 'text-err' : 'text-fg-subtle')} aria-live={over ? 'polite' : 'off'}>
      {value.toLocaleString('en-US')} / {max.toLocaleString('en-US')}
    </span>
  )
}

function PhotoTile({
  item,
  cover,
  onRemove,
  onCover,
}: {
  item: PhotoItem
  cover: boolean
  onRemove: () => void
  onCover: () => void
}) {
  const failed = item.status === 'failed'
  return (
    <li className="relative">
      <div
        className={cn(
          'relative aspect-[4/3] overflow-hidden rounded-lg bg-raised ring-1 ring-border ring-inset',
          failed && 'ring-err/50'
        )}
      >
        {item.src && (
          // eslint-disable-next-line @next/next/no-img-element -- local previews and Convex storage URLs
          <img
            src={item.src}
            alt=""
            className={cn('size-full object-cover', (item.status === 'uploading' || failed) && 'opacity-40')}
          />
        )}
        {item.status === 'uploading' && (
          <span className="absolute inset-0 flex items-center justify-center">
            <LoaderCircle aria-label="Uploading" className="size-5 animate-spin text-fg" />
          </span>
        )}
        {cover && !failed && (
          <span className="absolute bottom-1.5 left-1.5 inline-flex h-5 items-center rounded bg-panel/90 px-1.5 text-[11px]/4 font-medium text-fg shadow-card">
            Cover
          </span>
        )}
        <div className="absolute top-1.5 right-1.5 flex gap-1">
          {!cover && !failed && item.status !== 'uploading' && (
            <TileButton label="Make cover" onClick={onCover}>
              <Star />
            </TileButton>
          )}
          <TileButton label="Remove photo" onClick={onRemove}>
            <X />
          </TileButton>
        </div>
      </div>
      {failed && <p className="mt-1 line-clamp-2 text-xs/4 text-err">{item.message}</p>}
    </li>
  )
}

function TileButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip content={label}>
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        className="inline-flex size-7 items-center justify-center rounded-md bg-panel/90 text-fg-muted shadow-card ring-1 ring-border-strong backdrop-blur-sm transition-colors duration-150 hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent *:size-3.5"
      >
        {children}
      </button>
    </Tooltip>
  )
}

/** The build's compatibility verdict, so the owner sees what readers will. */
function useVerdict(buildId: Id<'builds'>) {
  const view = useQuery(api.builds.get, { id: buildId })
  const lines = useMemo(() => (view ? joinLines(view.build, view.products) : []), [view])
  const { issues } = useCompat(view?.build.layout ?? '5.1', lines, view?.build.room)
  return view ? verdictOf(issues) : null
}
