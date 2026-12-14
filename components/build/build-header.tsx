'use client'

/**
 * The build page header: inline-editable name, layout, part count, total,
 * Share, the "My builds" switcher and the more menu (duplicate, new, clear,
 * delete).
 */
import { useMutation, useQuery } from 'convex/react'
import { Check, ChevronsUpDown, Copy, Eraser, FilePlus2, MoreHorizontal, Pencil, Share2, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Alert, AlertActions, AlertDescription, AlertTitle } from '@/components/catalyst/alert'
import { Button } from '@/components/catalyst/button'
import {
  Dropdown,
  DropdownButton,
  DropdownDescription,
  DropdownDivider,
  DropdownHeading,
  DropdownItem,
  DropdownLabel,
  DropdownMenu,
  DropdownSection,
} from '@/components/catalyst/dropdown'
import { Listbox, ListboxDescription, ListboxLabel, ListboxOption } from '@/components/catalyst/listbox'
import { Price } from '@/components/ui/price'
import { api } from '@/convex/_generated/api'
import { setCurrentBuildId, type CurrentBuild } from '@/hooks/useCurrentBuild'
import { useEnsureSession } from '@/lib/auth/client'
import { formatPrice, formatRelative } from '@/lib/ui/format'
import { cn } from '@/lib/ui/cn'
import { errorMessage, showBuildToast } from './build-toast'
import { copyName, LAYOUT_OPTIONS, layoutDescription, layoutLabel, SOUNDBAR_LAYOUT, type BuildWithLines, type Totals } from './model'
import { ShareDialog } from './share-dialog'
import { PublishBuildButton } from '@/components/community'

// ---------------------------------------------------------------------------
// Name
// ---------------------------------------------------------------------------

function BuildName({ name, onRename }: { name: string; onRename: (n: string) => Promise<void> }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(name)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!editing) setDraft(name)
  }, [name, editing])
  useEffect(() => {
    if (editing) input.current?.select()
  }, [editing])

  async function commit() {
    setEditing(false)
    const next = draft.trim().replace(/\s+/g, ' ')
    if (next === '' || next === name) {
      setDraft(name)
      return
    }
    try {
      await onRename(next)
    } catch (e) {
      setDraft(name)
      showBuildToast({ message: errorMessage(e), tone: 'err' })
    }
  }

  const type = 'text-2xl/8 font-semibold tracking-[-0.02em] sm:text-[1.75rem]/9'

  if (editing) {
    return (
      <input
        ref={input}
        value={draft}
        maxLength={80}
        aria-label="Build name"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => void commit()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            void commit()
          } else if (e.key === 'Escape') {
            setDraft(name)
            setEditing(false)
          }
        }}
        className={cn(
          type,
          '-mx-2 w-full max-w-xl rounded-lg border border-border-strong bg-panel px-2 text-fg shadow-card outline-none focus:outline-2 focus:outline-offset-1 focus:outline-accent'
        )}
      />
    )
  }
  return (
    <h1 className="min-w-0">
      <button
        type="button"
        onClick={() => setEditing(true)}
        className={cn(
          type,
          'group -mx-2 flex max-w-full items-center gap-2 rounded-lg border border-transparent px-2 text-left text-fg transition-colors hover:border-border focus-visible:outline-2 focus-visible:outline-accent'
        )}
      >
        <span className="truncate">{name}</span>
        <Pencil
          aria-hidden="true"
          className="size-4 shrink-0 text-fg-subtle opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
          strokeWidth={1.75}
        />
        <span className="sr-only">Rename</span>
      </button>
    </h1>
  )
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

export function LayoutSelect({
  value,
  onChange,
  className,
}: {
  value: string
  onChange: (layout: string) => void
  className?: string
}) {
  const options: string[] = (LAYOUT_OPTIONS as readonly string[]).includes(value)
    ? [...LAYOUT_OPTIONS]
    : [value, ...LAYOUT_OPTIONS]
  return (
    <Listbox value={value} onChange={onChange} aria-label="Speaker layout" className={className}>
      {options.map((l) => (
        <ListboxOption key={l} value={l}>
          <ListboxLabel className="tabular-nums">{layoutLabel(l)}</ListboxLabel>
          <ListboxDescription>{layoutDescription(l)}</ListboxDescription>
        </ListboxOption>
      ))}
    </Listbox>
  )
}

// ---------------------------------------------------------------------------
// My builds switcher
// ---------------------------------------------------------------------------

function BuildSwitcher({ currentId, onNew }: { currentId: string; onNew: () => void }) {
  const mine = useQuery(api.builds.listMine, {})
  return (
    <Dropdown>
      <DropdownButton outline aria-label="My builds">
        <span className="max-sm:hidden">My builds</span>
        <span className="sm:hidden">Builds</span>
        <ChevronsUpDown data-slot="icon" />
      </DropdownButton>
      <DropdownMenu anchor="bottom end" className="max-h-96 min-w-72 max-w-[calc(100vw-2rem)]">
        <DropdownSection>
          <DropdownHeading>My builds</DropdownHeading>
          {mine === undefined && (
            <DropdownItem disabled>
              <DropdownLabel className="text-fg-subtle">Loading</DropdownLabel>
            </DropdownItem>
          )}
          {mine?.map((b) => (
            <DropdownItem
              key={b._id}
              onClick={() => {
                if (b._id !== currentId) setCurrentBuildId(b._id)
              }}
            >
              {b._id === currentId ? <Check data-slot="icon" className="text-accent-ink!" /> : <span data-slot="icon" />}
              <DropdownLabel className="truncate">{b.name}</DropdownLabel>
              <DropdownDescription className="col-start-2 tabular-nums">
                {layoutLabel(b.layout)} · {b.itemCount} {b.itemCount === 1 ? 'part' : 'parts'}
                {b.total > 0 ? ` · ${formatPrice(b.total, 'whole')}` : ''} · {formatRelative(b.updatedAt)}
              </DropdownDescription>
            </DropdownItem>
          ))}
        </DropdownSection>
        <DropdownDivider />
        <DropdownItem onClick={onNew}>
          <FilePlus2 data-slot="icon" />
          <DropdownLabel>Start a new build</DropdownLabel>
        </DropdownItem>
      </DropdownMenu>
    </Dropdown>
  )
}

// ---------------------------------------------------------------------------
// Header
// ---------------------------------------------------------------------------

export function BuildHeader({
  build,
  totals,
  current,
}: {
  build: BuildWithLines
  totals: Totals
  current: CurrentBuild
}) {
  const [sharing, setSharing] = useState(false)
  const [confirm, setConfirm] = useState<'clear' | 'delete' | null>(null)
  const ensureSession = useEnsureSession()
  const create = useMutation(api.builds.create)
  const setSoundbar = useMutation(api.buildView.setSoundbarSetup)
  const duplicate = useMutation(api.builds.duplicate)
  const remove = useMutation(api.builds.delete)

  async function startNew() {
    try {
      await ensureSession()
      const soundbar = build.layout === SOUNDBAR_LAYOUT
      const { id } = await create({ layout: soundbar ? undefined : build.layout })
      // builds.create only takes channel layouts; a soundbar setup carries over in a second step.
      if (soundbar) await setSoundbar({ id })
      setCurrentBuildId(id)
      showBuildToast({ message: 'Started a new build' })
    } catch (e) {
      showBuildToast({ message: errorMessage(e), tone: 'err' })
    }
  }

  async function duplicateBuild() {
    try {
      const { id } = await duplicate({ id: build._id, name: copyName(build.name) })
      setCurrentBuildId(id)
      showBuildToast({ message: 'Duplicated. You’re editing the copy.' })
    } catch (e) {
      showBuildToast({ message: errorMessage(e), tone: 'err' })
    }
  }

  async function onConfirm() {
    const what = confirm
    setConfirm(null)
    try {
      if (what === 'clear') {
        await current.clear()
        showBuildToast({ message: 'Removed every part' })
      } else if (what === 'delete') {
        await remove({ id: build._id })
        setCurrentBuildId(null)
        showBuildToast({ message: `Deleted ${build.name}` })
      }
    } catch (e) {
      showBuildToast({ message: errorMessage(e), tone: 'err' })
    }
  }

  async function changeLayout(layout: string) {
    try {
      await current.setLayout(layout)
    } catch (e) {
      showBuildToast({ message: errorMessage(e), tone: 'err' })
    }
  }

  const unpriced = totals.unpriced

  return (
    <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0 flex-1">
        <BuildName name={build.name} onRename={current.rename} />
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm/6 text-fg-muted">
          <LayoutSelect value={build.layout} onChange={(l) => void changeLayout(l)} className="w-40" />
          <span className="tabular-nums">
            {totals.parts} {totals.parts === 1 ? 'part' : 'parts'}
          </span>
          <span aria-hidden="true" className="text-fg-subtle max-sm:hidden">
            ·
          </span>
          <span className="text-fg-subtle max-sm:hidden">Edited {formatRelative(build.updatedAt)}</span>
        </div>
      </div>

      <div className="flex flex-col gap-3 lg:items-end">
        <div className="flex items-baseline gap-3 max-md:hidden">
          {unpriced > 0 && (
            <span className="text-xs/5 text-fg-subtle tabular-nums">
              {unpriced} {unpriced === 1 ? 'part' : 'parts'} without a price
            </span>
          )}
          <Price value={totals.priced > 0 ? totals.total : null} style="whole" className="text-[2rem]/9 font-semibold tracking-[-0.02em] text-fg" emptyLabel="No prices yet" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <BuildSwitcher currentId={build._id} onNew={() => void startNew()} />
          <Button outline onClick={() => setSharing(true)}>
            <Share2 data-slot="icon" />
            Share
          </Button>
          <PublishBuildButton buildId={build._id} />
          <Dropdown>
            <DropdownButton plain aria-label="More actions" className="px-2!">
              <MoreHorizontal data-slot="icon" />
            </DropdownButton>
            <DropdownMenu anchor="bottom end">
              <DropdownItem onClick={() => void duplicateBuild()}>
                <Copy data-slot="icon" />
                <DropdownLabel>Duplicate</DropdownLabel>
              </DropdownItem>
              <DropdownItem onClick={() => void startNew()}>
                <FilePlus2 data-slot="icon" />
                <DropdownLabel>Start a new build</DropdownLabel>
              </DropdownItem>
              <DropdownDivider />
              <DropdownItem disabled={build.lines.length === 0} onClick={() => setConfirm('clear')}>
                <Eraser data-slot="icon" />
                <DropdownLabel>Remove every part</DropdownLabel>
              </DropdownItem>
              <DropdownItem onClick={() => setConfirm('delete')}>
                <Trash2 data-slot="icon" className="text-err!" />
                <DropdownLabel className="text-err">Delete build</DropdownLabel>
              </DropdownItem>
            </DropdownMenu>
          </Dropdown>
        </div>
      </div>

      <ShareDialog build={build} open={sharing} onClose={() => setSharing(false)} />

      <Alert open={confirm !== null} onClose={() => setConfirm(null)} size="sm">
        <AlertTitle>{confirm === 'delete' ? `Delete ${build.name}?` : 'Remove every part?'}</AlertTitle>
        <AlertDescription>
          {confirm === 'delete'
            ? 'The build and its share link go away for good.'
            : `${totals.parts} ${totals.parts === 1 ? 'part comes' : 'parts come'} out of this build. The name, layout and room stay.`}
        </AlertDescription>
        <AlertActions>
          <Button plain onClick={() => setConfirm(null)}>
            Cancel
          </Button>
          <Button color="err" onClick={() => void onConfirm()}>
            {confirm === 'delete' ? 'Delete build' : 'Remove parts'}
          </Button>
        </AlertActions>
      </Alert>
    </header>
  )
}
