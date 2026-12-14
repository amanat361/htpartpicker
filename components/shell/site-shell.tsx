'use client'

import { BookOpen, Hammer, House, Layers, type LucideIcon } from 'lucide-react'
import { Suspense, useMemo } from 'react'
import { CommandPaletteProvider, type CommandItem, type CommandSource } from '@/components/ui/command-palette'
import { CATEGORY_ICONS } from './category-icon'
import { CommandSources } from './command-sources'
import { CATEGORIES, NAV_LINKS, categoryHref } from './nav'
import { HeaderFallback } from './shell-fallback'
import { SiteHeader } from './site-header'

const PAGE_ICONS: Record<string, LucideIcon> = { '/': House, '/build': Hammer, '/compare': Layers, '/guides': BookOpen }

function staticCommands(): CommandItem[] {
  return [
    { id: 'page:build', label: 'Start a build', group: 'Pages', href: '/build', icon: PAGE_ICONS['/build'], keywords: ['new', 'list', 'my build'] },
    ...NAV_LINKS.map((l) => ({ id: `page:${l.href}`, label: l.label, group: 'Pages', href: l.href, icon: l.icon })),
    { id: 'page:compare', label: 'Compare parts', group: 'Pages', href: '/compare', icon: PAGE_ICONS['/compare'] },
    { id: 'page:home', label: 'Home', group: 'Pages', href: '/', icon: PAGE_ICONS['/'] },
    ...CATEGORIES.map((c) => ({
      id: `category:${c.key}`,
      label: c.plural,
      group: 'Categories',
      href: categoryHref(c.slug),
      icon: CATEGORY_ICONS[c.icon],
      keywords: [c.label, c.key],
    })),
  ]
}

/**
 * The app chrome every page sits in: sticky header, command palette, main and footer slot.
 * The palette searches parts, the viewer's builds and guides (CommandSources); `searchSources`
 * and `useCommandSource` add more.
 */
export function SiteShell({
  children,
  footer,
  searchSources,
}: {
  children: React.ReactNode
  footer?: React.ReactNode
  searchSources?: CommandSource[]
}) {
  const items = useMemo(staticCommands, [])
  return (
    <CommandPaletteProvider items={items} sources={searchSources}>
      <CommandSources />
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-accent px-3 py-2 text-sm font-semibold text-accent-fg focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <div className="flex min-h-dvh flex-col">
        {/* The header reads the pathname: on dynamic routes that streams in after the static shell. */}
        <Suspense fallback={<HeaderFallback />}>
          <SiteHeader />
        </Suspense>
        <main id="main" className="flex-1">
          {children}
        </main>
        {footer}
      </div>
    </CommandPaletteProvider>
  )
}
