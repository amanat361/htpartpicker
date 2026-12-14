'use client'

import * as Headless from '@headlessui/react'
import { useMutation } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { Check, ChevronDown, Copy, FolderOpen, Globe, Link2, Lock, Pencil, Plus, Trash2 } from 'lucide-react'
import NextLink from 'next/link'
import { useState } from 'react'
import { Badge } from '@/components/catalyst/badge'
import { Button } from '@/components/catalyst/button'
import { Dialog, DialogActions, DialogBody, DialogDescription, DialogTitle } from '@/components/catalyst/dialog'
import { ErrorMessage, Field, Label } from '@/components/catalyst/fieldset'
import { Input } from '@/components/catalyst/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/catalyst/table'
import { errorMessage, showBuildToast } from '@/components/build/build-toast'
import { layoutLabel } from '@/components/build/model'
import { EmptyState } from '@/components/ui/empty-state'
import { Price } from '@/components/ui/price'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip } from '@/components/ui/tooltip'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { setCurrentBuildId, useCurrentBuildId } from '@/hooks/useCurrentBuild'
import { cn } from '@/lib/ui/cn'
import { formatRelative, pluralize } from '@/lib/ui/format'

export type MyBuild = FunctionReturnType<typeof api.builds.listMine>[number]
type Visibility = MyBuild['visibility']

const VISIBILITY = {
  private: { label: 'Only me', icon: Lock, body: 'The link stops working for everyone else.' },
  unlisted: { label: 'Anyone with the link', icon: Link2, body: 'They can view and clone it. Not listed anywhere.' },
  public: { label: 'Public', icon: Globe, body: 'Listed in community builds.' },
} as const

const SHORT: Record<Visibility, string> = { private: 'Private', unlisted: 'Link', public: 'Public' }

function buildHref(id: string) {
  return `/build/${id}`
}

/**
 * The visitor's builds as a flat table (cards of rows on phones): open, rename, duplicate,
 * delete with a confirm, and who can open the link. Most recently edited first.
 */
export function MyBuilds({ builds }: { builds: MyBuild[] | undefined }) {
  const currentId = useCurrentBuildId()
  const [renaming, setRenaming] = useState<MyBuild | null>(null)
  const [deleting, setDeleting] = useState<MyBuild | null>(null)
  const duplicate = useMutation(api.builds.duplicate)
  const [busyId, setBusyId] = useState<string | null>(null)

  async function onDuplicate(b: MyBuild) {
    setBusyId(b._id)
    try {
      const { id } = await duplicate({ id: b._id })
      showBuildToast({ message: `Made a copy of ${b.name}`, action: { label: 'Open', href: buildHref(id) } })
    } catch (e) {
      showBuildToast({ message: errorMessage(e, 'Couldn’t copy that build. Try again.'), tone: 'err' })
    } finally {
      setBusyId(null)
    }
  }

  if (builds === undefined) return <BuildsSkeleton />

  if (builds.length === 0) {
    return (
      <EmptyState
        icon={FolderOpen}
        title="No builds yet"
        description="Pick a display, a receiver and speakers. Your build shows up here."
        action={
          <Button href="/build">
            <Plus data-slot="icon" />
            Start a build
          </Button>
        }
        className="py-16"
      />
    )
  }

  const actions = (b: MyBuild) => (
    <RowActions
      build={b}
      busy={busyId === b._id}
      onRename={() => setRenaming(b)}
      onDuplicate={() => void onDuplicate(b)}
      onDelete={() => setDeleting(b)}
    />
  )

  return (
    <>
      {/* Phones: one block per build */}
      <ul className="divide-y divide-border border-y border-border md:hidden">
        {builds.map((b) => (
          <li key={b._id} className="py-3.5">
            <NextLink href={buildHref(b._id)} className="-mx-2 flex items-start gap-3 rounded-lg px-2 py-1 hover:bg-raised">
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-[15px]/6 font-medium text-fg">{b.name}</span>
                  {b._id === currentId && <CurrentBadge />}
                </span>
                <span className="mt-0.5 block text-sm/5 text-fg-muted tabular-nums">
                  {layoutLabel(b.layout)} · {partsLabel(b.itemCount)} · {formatRelative(b.updatedAt)}
                </span>
              </span>
              <Price value={b.itemCount > 0 ? b.total : null} style="whole" className="shrink-0 pt-px text-[15px]/6 font-medium text-fg" />
            </NextLink>
            <div className="mt-2 flex items-center justify-between gap-3">
              <VisibilityControl build={b} />
              {actions(b)}
            </div>
          </li>
        ))}
      </ul>

      {/* Tablet and up: flat table on the page */}
      <div className="hidden md:block">
        <Table className="[--gutter:--spacing(1)]">
          <TableHead>
            <TableRow>
              <TableHeader>Name</TableHeader>
              <TableHeader>Layout</TableHeader>
              <TableHeader className="text-right">Parts</TableHeader>
              <TableHeader className="text-right">Total</TableHeader>
              <TableHeader>Updated</TableHeader>
              <TableHeader>Who can open it</TableHeader>
              <TableHeader>
                <span className="sr-only">Actions</span>
              </TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {builds.map((b) => (
              <TableRow key={b._id} href={buildHref(b._id)} title={`Open ${b.name}`}>
                <TableCell className="max-w-72">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-medium text-fg">{b.name}</span>
                    {b._id === currentId && <CurrentBadge />}
                  </span>
                </TableCell>
                <TableCell className="font-mono text-[13px] text-fg-muted">{layoutLabel(b.layout)}</TableCell>
                <TableCell className="text-right text-fg-muted">{b.itemCount}</TableCell>
                <TableCell className="text-right">
                  <Price value={b.itemCount > 0 ? b.total : null} style="whole" className="font-medium" />
                </TableCell>
                <TableCell className="text-fg-muted">
                  <time dateTime={new Date(b.updatedAt).toISOString()}>{formatRelative(b.updatedAt)}</time>
                </TableCell>
                <TableCell>
                  <div className="relative z-10 w-fit">
                    <VisibilityControl build={b} />
                  </div>
                </TableCell>
                <TableCell className="w-0">
                  <div className="relative z-10 flex justify-end">{actions(b)}</div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <RenameDialog build={renaming} onClose={() => setRenaming(null)} />
      <DeleteDialog build={deleting} currentId={currentId} onClose={() => setDeleting(null)} />
    </>
  )
}

function partsLabel(n: number) {
  return n === 0 ? 'No parts' : pluralize(n, 'part')
}

function CurrentBadge() {
  return (
    <Badge color="accent" className="shrink-0" title="Add to build buttons add parts to this build">
      Current
    </Badge>
  )
}

// ---------------------------------------------------------------------------
// Row actions
// ---------------------------------------------------------------------------

function IconButton({
  label,
  onClick,
  disabled,
  tone,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  tone?: 'err'
  children: React.ReactNode
}) {
  return (
    <Tooltip content={label}>
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        disabled={disabled}
        className={cn(
          'inline-flex size-9 items-center justify-center rounded-lg border border-border-strong bg-panel text-fg-subtle shadow-card transition-colors duration-150 sm:size-8',
          'hover:bg-raised hover:text-fg disabled:opacity-50',
          tone === 'err' && 'hover:text-err'
        )}
      >
        {children}
      </button>
    </Tooltip>
  )
}

function RowActions({
  build,
  busy,
  onRename,
  onDuplicate,
  onDelete,
}: {
  build: MyBuild
  busy: boolean
  onRename: () => void
  onDuplicate: () => void
  onDelete: () => void
}) {
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <IconButton label={`Rename ${build.name}`} onClick={onRename}>
        <Pencil aria-hidden="true" className="size-4" strokeWidth={1.75} />
      </IconButton>
      <IconButton label={`Duplicate ${build.name}`} onClick={onDuplicate} disabled={busy}>
        <Copy aria-hidden="true" className="size-4" strokeWidth={1.75} />
      </IconButton>
      <IconButton label={`Delete ${build.name}`} onClick={onDelete} tone="err">
        <Trash2 aria-hidden="true" className="size-4" strokeWidth={1.75} />
      </IconButton>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Visibility
// ---------------------------------------------------------------------------

function VisibilityControl({ build }: { build: MyBuild }) {
  const setVisibility = useMutation(api.builds.setVisibility).withOptimisticUpdate((store, args) => {
    const list = store.getQuery(api.builds.listMine, {})
    if (list) {
      store.setQuery(
        api.builds.listMine,
        {},
        list.map((b) => (b._id === args.id ? { ...b, visibility: args.visibility } : b))
      )
    }
  })
  const current = VISIBILITY[build.visibility]
  const Icon = current.icon

  if (build.visibility === 'public') {
    return (
      <Tooltip content="Listed in community builds. Unpublish it from the build page first.">
        <span tabIndex={0} className="inline-flex rounded-md">
          <Badge color="info">
            <Icon data-slot="icon" aria-hidden="true" strokeWidth={1.9} />
            Public
          </Badge>
        </span>
      </Tooltip>
    )
  }

  async function choose(v: 'private' | 'unlisted') {
    if (v === build.visibility) return
    try {
      await setVisibility({ id: build._id as Id<'builds'>, visibility: v })
      showBuildToast({ message: v === 'private' ? `${build.name} is now private` : `Anyone with the link can open ${build.name}` })
    } catch (e) {
      showBuildToast({ message: errorMessage(e), tone: 'err' })
    }
  }

  return (
    <Headless.Menu>
      <Headless.MenuButton
        aria-label={`Who can open ${build.name}: ${current.label}`}
        className="group inline-flex items-center gap-1.5 rounded-md bg-fg/7 py-0.5 pr-1 pl-1.5 text-sm/5 font-medium text-fg-muted transition-colors duration-150 hover:bg-fg/12 hover:text-fg data-open:bg-fg/12 sm:text-xs/5"
      >
        <Icon aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.9} />
        {SHORT[build.visibility]}
        <ChevronDown aria-hidden="true" className="size-3.5 shrink-0 text-fg-subtle" strokeWidth={1.9} />
      </Headless.MenuButton>
      <Headless.MenuItems
        transition
        anchor="bottom start"
        className="z-50 w-72 origin-(--anchor) rounded-xl bg-overlay/95 p-1 shadow-pop ring-1 ring-border-strong backdrop-blur-xl transition duration-150 ease-out [--anchor-gap:--spacing(1.5)] focus:outline-hidden data-closed:scale-[0.97] data-closed:opacity-0 data-leave:duration-100"
      >
        {(['unlisted', 'private'] as const).map((v) => {
          const o = VISIBILITY[v]
          const selected = build.visibility === v
          return (
            <Headless.MenuItem key={v}>
              <button
                type="button"
                onClick={() => void choose(v)}
                className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left data-focus:bg-raised"
              >
                <o.icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-fg-subtle" strokeWidth={1.75} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm/5 font-medium text-fg">{o.label}</span>
                  <span className="block text-xs/5 text-fg-muted">{o.body}</span>
                </span>
                {selected && <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent-ink" strokeWidth={2} />}
              </button>
            </Headless.MenuItem>
          )
        })}
      </Headless.MenuItems>
    </Headless.Menu>
  )
}

// ---------------------------------------------------------------------------
// Dialogs
// ---------------------------------------------------------------------------

function RenameDialog({ build, onClose }: { build: MyBuild | null; onClose: () => void }) {
  // Keep the last build while the dialog animates out.
  const [shown, setShown] = useState<MyBuild | null>(build)
  if (build !== null && build !== shown) setShown(build)
  return (
    <Dialog open={build !== null} onClose={onClose} size="sm">
      {shown && <RenameForm key={shown._id} build={shown} onDone={onClose} />}
    </Dialog>
  )
}

function RenameForm({ build, onDone }: { build: MyBuild; onDone: () => void }) {
  const rename = useMutation(api.builds.rename).withOptimisticUpdate((store, args) => {
    const list = store.getQuery(api.builds.listMine, {})
    if (list) {
      store.setQuery(
        api.builds.listMine,
        {},
        list.map((b) => (b._id === args.id ? { ...b, name: args.name.trim().replace(/\s+/g, ' ') } : b))
      )
    }
  })
  const [name, setName] = useState(build.name)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    const clean = name.trim().replace(/\s+/g, ' ')
    if (clean === '') return setError('Give the build a name.')
    if (clean.length > 80) return setError('Keep the name under 80 characters.')
    if (clean === build.name) return onDone()
    setSaving(true)
    try {
      await rename({ id: build._id, name: clean })
      onDone()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <DialogTitle>Rename build</DialogTitle>
      <DialogBody>
        <Field>
          <Label>Name</Label>
          <Input
            value={name}
            maxLength={100}
            invalid={error !== null}
            onChange={(e) => {
              setName(e.target.value)
              setError(null)
            }}
            onFocus={(e) => e.currentTarget.select()}
          />
          {error && <ErrorMessage>{error}</ErrorMessage>}
        </Field>
      </DialogBody>
      <DialogActions>
        <Button plain onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          Save name
        </Button>
      </DialogActions>
    </form>
  )
}

function DeleteDialog({ build, currentId, onClose }: { build: MyBuild | null; currentId: string | null; onClose: () => void }) {
  const remove = useMutation(api.builds.delete).withOptimisticUpdate((store, args) => {
    const list = store.getQuery(api.builds.listMine, {})
    if (list) store.setQuery(api.builds.listMine, {}, list.filter((b) => b._id !== args.id))
  })
  const [shown, setShown] = useState<MyBuild | null>(build)
  const [deleting, setDeleting] = useState(false)
  if (build !== null && build !== shown) setShown(build)

  async function confirm() {
    if (!shown) return
    setDeleting(true)
    try {
      await remove({ id: shown._id })
      if (currentId === shown._id) setCurrentBuildId(null)
      showBuildToast({ message: `Deleted ${shown.name}` })
      onClose()
    } catch (e) {
      showBuildToast({ message: errorMessage(e, 'Couldn’t delete that build. Try again.'), tone: 'err' })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Dialog open={build !== null} onClose={onClose} size="sm">
      <DialogTitle>Delete {shown?.name}?</DialogTitle>
      <DialogDescription>
        {shown?.visibility === 'public'
          ? 'It leaves community builds with its votes and comments, and its link stops working. You can’t undo this.'
          : 'Its share link stops working. You can’t undo this.'}
      </DialogDescription>
      <DialogActions>
        <Button plain onClick={onClose}>
          Cancel
        </Button>
        <Button color="err" onClick={() => void confirm()} disabled={deleting}>
          Delete build
        </Button>
      </DialogActions>
    </Dialog>
  )
}

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

export function BuildsSkeleton() {
  return (
    <div role="status" aria-label="Loading your builds">
      <ul className="divide-y divide-border border-y border-border md:hidden">
        {[0, 1, 2].map((i) => (
          <li key={i} className="space-y-2.5 py-4">
            <div className="flex justify-between gap-6">
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="h-4 w-14" />
            </div>
            <Skeleton className="h-3.5 w-3/5" />
          </li>
        ))}
      </ul>
      <div className="hidden md:block">
        <div className="flex gap-6 border-b border-border-strong px-1 py-2.5">
          {[28, 10, 8, 10, 12, 16].map((w, i) => (
            <Skeleton key={i} className="h-3" style={{ width: `${w}%` }} />
          ))}
        </div>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-6 border-b border-border px-1 py-4.5">
            <Skeleton className="h-4 w-[28%]" />
            <Skeleton className="h-4 w-[10%]" />
            <Skeleton className="h-4 w-[8%]" />
            <Skeleton className="h-4 w-[10%]" />
            <Skeleton className="h-4 w-[12%]" />
            <Skeleton className="h-5 w-[10%]" />
            <span className="ml-auto flex gap-1.5">
              <Skeleton className="size-8" />
              <Skeleton className="size-8" />
              <Skeleton className="size-8" />
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
