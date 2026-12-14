'use client'

import * as Headless from '@headlessui/react'
import { ArrowDown, ArrowUp, CornerDownLeft, Search, type LucideIcon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { cn } from '@/lib/ui/cn'
import { Kbd } from './kbd'

/**
 * Command palette: Cmd/Ctrl+K anywhere, or "/" when the page has no search field of its own.
 *
 * Data comes from two places:
 * - `items`: static commands (pages, categories) passed to <CommandPaletteProvider>.
 * - sources: functions `(query) => CommandItem[] | Promise<CommandItem[]>`, passed as the provider's
 *   `sources` prop or registered from any client component with `useCommandSource(source)` while it
 *   is mounted. Phase 3 plugs product, build and guide search in here.
 *
 * A page that has its own search input marks it with `data-search-target`; "/" focuses that
 * input instead of opening the palette.
 */

export type CommandItem = {
  id: string
  label: string
  /** Group heading, sentence case: "Pages", "Categories", "Products". */
  group: string
  href?: string
  onSelect?: () => void
  icon?: LucideIcon
  /** Short muted text on the right: a brand, a price, a category. */
  hint?: string
  /** Extra words that should match this item. */
  keywords?: string[]
}

export type CommandSource = (query: string) => CommandItem[] | Promise<CommandItem[]>

type PaletteContext = {
  isOpen: boolean
  open: () => void
  close: () => void
  toggle: () => void
  registerSource: (source: CommandSource) => () => void
}

const Ctx = createContext<PaletteContext | null>(null)

export function useCommandPalette(): PaletteContext {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useCommandPalette must be used inside <CommandPaletteProvider>')
  return ctx
}

/** Register a search source for as long as the calling component is mounted. Pass a stable function. */
export function useCommandSource(source: CommandSource | null | undefined) {
  const ctx = useContext(Ctx)
  const register = ctx?.registerSource
  useEffect(() => {
    if (!source || !register) return
    return register(source)
  }, [source, register])
}

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

const NO_ITEMS: CommandItem[] = []
const NO_SOURCES: CommandSource[] = []

export function CommandPaletteProvider({
  items = NO_ITEMS,
  sources = NO_SOURCES,
  children,
}: {
  items?: CommandItem[]
  sources?: CommandSource[]
  children: React.ReactNode
}) {
  const [isOpen, setOpen] = useState(false)
  const [registered, setRegistered] = useState<CommandSource[]>([])

  const open = useCallback(() => setOpen(true), [])
  const close = useCallback(() => setOpen(false), [])
  const toggle = useCallback(() => setOpen((v) => !v), [])
  const registerSource = useCallback((source: CommandSource) => {
    setRegistered((list) => [...list, source])
    return () => setRegistered((list) => list.filter((s) => s !== source))
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((v) => !v)
        return
      }
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !isEditable(e.target)) {
        e.preventDefault()
        const field = document.querySelector<HTMLElement>('[data-search-target]')
        if (field) {
          field.focus()
          if (field instanceof HTMLInputElement) field.select()
        } else {
          setOpen(true)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const allSources = useMemo(() => [...sources, ...registered], [sources, registered])
  const value = useMemo(
    () => ({ isOpen, open, close, toggle, registerSource }),
    [isOpen, open, close, toggle, registerSource]
  )

  return (
    <Ctx.Provider value={value}>
      {children}
      <CommandPalette open={isOpen} onClose={close} items={items} sources={allSources} />
    </Ctx.Provider>
  )
}

function score(item: CommandItem, q: string): number {
  const label = item.label.toLowerCase()
  if (label === q) return 100
  if (label.startsWith(q)) return 80
  if (label.split(/\s+/).some((w) => w.startsWith(q))) return 60
  if (label.includes(q)) return 40
  if (item.keywords?.some((k) => k.toLowerCase().includes(q))) return 20
  if (item.group.toLowerCase().startsWith(q)) return 10
  return 0
}

function filterStatic(items: CommandItem[], query: string): CommandItem[] {
  const q = query.trim().toLowerCase()
  if (!q) return items
  return items
    .map((item, index) => ({ item, index, s: score(item, q) }))
    .filter((r) => r.s > 0)
    .sort((a, b) => b.s - a.s || a.index - b.index)
    .map((r) => r.item)
}

function groupItems(items: CommandItem[]): [string, CommandItem[]][] {
  const groups = new Map<string, CommandItem[]>()
  for (const item of items) {
    const list = groups.get(item.group)
    if (list) list.push(item)
    else groups.set(item.group, [item])
  }
  return [...groups.entries()]
}

export function CommandPalette({
  open,
  onClose,
  items,
  sources,
  placeholder = 'Search parts, categories and pages',
}: {
  open: boolean
  onClose: () => void
  items: CommandItem[]
  sources: CommandSource[]
  placeholder?: string
}) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [remote, setRemote] = useState<CommandItem[]>([])
  const [searching, setSearching] = useState(false)
  const requestId = useRef(0)

  // Run async sources with a small debounce. The previous results stay on screen until the new
  // ones arrive, so the list never blanks while typing.
  useEffect(() => {
    const q = deferredQuery.trim()
    const id = ++requestId.current
    if (!q || sources.length === 0) {
      startTransition(() => {
        setRemote([])
        setSearching(false)
      })
      return
    }
    setSearching(true)
    const t = setTimeout(async () => {
      const results = await Promise.allSettled(sources.map((s) => Promise.resolve(s(q))))
      if (id !== requestId.current) return
      const merged = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
      setRemote(merged)
      setSearching(false)
    }, 120)
    return () => clearTimeout(t)
  }, [deferredQuery, sources])

  const results = useMemo(() => {
    const local = filterStatic(items, deferredQuery)
    const seen = new Set(local.map((i) => i.id))
    return [...local, ...remote.filter((i) => !seen.has(i.id))]
  }, [items, deferredQuery, remote])

  const grouped = useMemo(() => groupItems(results), [results])

  const handleClose = () => {
    onClose()
    // Reset after the leave transition so the list doesn't visibly empty while fading out.
    setTimeout(() => {
      setQuery('')
      setRemote([])
    }, 160)
  }

  const handleSelect = (item: CommandItem | null) => {
    if (!item) return
    handleClose()
    if (item.onSelect) item.onSelect()
    else if (item.href) router.push(item.href)
  }

  return (
    <Headless.Dialog open={open} onClose={handleClose} className="relative z-50">
      <Headless.DialogBackdrop
        transition
        className="fixed inset-0 bg-scrim backdrop-blur-[2px] transition duration-150 ease-out data-closed:opacity-0"
      />
      <div className="fixed inset-0 overflow-y-auto px-4 pt-[12vh] pb-4 sm:px-6 sm:pt-[14vh]">
        <Headless.DialogPanel
          transition
          className="mx-auto w-full max-w-xl overflow-hidden rounded-xl bg-overlay shadow-pop ring-1 ring-border-strong transition duration-180 ease-out data-closed:scale-[0.98] data-closed:opacity-0 data-leave:duration-120 data-leave:ease-in"
        >
          <Headless.DialogTitle className="sr-only">Search</Headless.DialogTitle>
          <Headless.Combobox<CommandItem | null> immediate onChange={handleSelect} by="id">
            <div className="relative flex items-center border-b border-border">
              <Search
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute left-4 size-4 transition-colors',
                  searching ? 'text-accent-ink' : 'text-fg-subtle'
                )}
              />
              <Headless.ComboboxInput
                autoFocus
                aria-label="Search"
                className="h-12 w-full bg-transparent pr-14 pl-11 text-base text-fg outline-none placeholder:text-fg-subtle sm:text-sm"
                placeholder={placeholder}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  // The combobox's own Esc clears the text but not our results; close instead.
                  if (e.key === 'Escape') {
                    e.preventDefault()
                    handleClose()
                  }
                }}
                autoComplete="off"
                spellCheck={false}
              />
              <span className="absolute right-3 hidden sm:block">
                <Kbd>Esc</Kbd>
              </span>
            </div>

            {results.length > 0 ? (
              <Headless.ComboboxOptions
                static
                className="max-h-[min(60vh,26rem)] scroll-py-2 overflow-y-auto overscroll-contain p-2"
              >
                {grouped.map(([group, list]) => (
                  <div key={group} className="pb-1 last:pb-0">
                    <div className="px-2.5 pt-2 pb-1 text-xs/5 font-medium text-fg-subtle">{group}</div>
                    {list.map((item) => {
                      const Icon = item.icon
                      return (
                        <Headless.ComboboxOption
                          key={item.id}
                          value={item}
                          className="group flex cursor-default items-center gap-3 rounded-lg px-2.5 py-2 text-sm/6 text-fg select-none data-focus:bg-raised"
                        >
                          {Icon && (
                            <Icon
                              aria-hidden="true"
                              strokeWidth={1.75}
                              className="size-4 shrink-0 text-fg-subtle group-data-focus:text-accent-ink"
                            />
                          )}
                          <span className="min-w-0 flex-1 truncate">{item.label}</span>
                          {item.hint && (
                            <span className="shrink-0 text-xs text-fg-subtle tabular-nums">{item.hint}</span>
                          )}
                          <CornerDownLeft
                            aria-hidden="true"
                            className="hidden size-3.5 shrink-0 text-fg-subtle group-data-focus:block"
                          />
                        </Headless.ComboboxOption>
                      )
                    })}
                  </div>
                ))}
              </Headless.ComboboxOptions>
            ) : (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-medium text-fg">
                  {searching ? 'Searching' : `Nothing matches "${deferredQuery.trim()}"`}
                </p>
                {!searching && (
                  <p className="mt-1 text-sm text-fg-muted">Try a brand, a model number or a category.</p>
                )}
              </div>
            )}
          </Headless.Combobox>

          <div className="hidden items-center gap-4 border-t border-border px-4 py-2.5 text-xs text-fg-subtle sm:flex">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex gap-0.5">
                <KeyIcon icon={ArrowUp} label="Up" />
                <KeyIcon icon={ArrowDown} label="Down" />
              </span>
              Move
            </span>
            <span className="inline-flex items-center gap-1.5">
              <KeyIcon icon={CornerDownLeft} label="Enter" />
              Open
            </span>
            <span className="ml-auto inline-flex items-center gap-1.5">
              <Kbd keys={['/']} />
              Search from anywhere
            </span>
          </div>
        </Headless.DialogPanel>
      </div>
    </Headless.Dialog>
  )
}

function KeyIcon({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <kbd
      aria-label={label}
      className="inline-flex size-5 items-center justify-center rounded-[5px] border border-border-strong bg-panel text-fg-muted shadow-[0_1px_0_0_var(--color-border-strong)]"
    >
      <Icon aria-hidden="true" className="size-3" />
    </kbd>
  )
}
