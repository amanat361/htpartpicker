'use client'

import * as Headless from '@headlessui/react'
import { ArrowRight, ChevronDown } from 'lucide-react'
import NextLink from 'next/link'
import { cn } from '@/lib/ui/cn'
import { CategoryIcon } from './category-icon'
import { CATEGORIES, categoryHref } from './nav'

/** "Browse parts": a two-column panel of every category, each with its one-line description. */
export function BrowseMenu({ current = false }: { current?: boolean }) {
  return (
    <Headless.Popover className="relative">
      <Headless.PopoverButton
        className={cn(
          'group relative flex items-center gap-1 rounded-lg px-2.5 py-2 text-sm/5 font-semibold whitespace-nowrap text-fg-muted transition-colors duration-150 xl:px-3',
          'hover:bg-raised hover:text-fg data-open:bg-raised data-open:text-fg',
          'focus:not-data-focus:outline-hidden data-focus:outline-2 data-focus:outline-offset-2 data-focus:outline-accent',
          current && 'text-fg'
        )}
      >
        Browse parts
        <ChevronDown
          aria-hidden="true"
          className="size-3.5 text-fg-subtle transition-transform duration-200 ease-out group-data-open:rotate-180"
        />
        {current && <span aria-hidden="true" className="absolute inset-x-2.5 -bottom-[13px] h-0.5 rounded-full bg-accent xl:inset-x-3" />}
      </Headless.PopoverButton>
      <Headless.PopoverPanel
        transition
        anchor={{ to: 'bottom start', gap: 14, offset: -8 }}
        className="z-50 w-[36rem] origin-(--anchor) rounded-xl bg-overlay/95 shadow-pop ring-1 ring-border-strong backdrop-blur-xl transition duration-180 ease-out focus:outline-hidden data-closed:scale-[0.98] data-closed:opacity-0 data-leave:duration-100 data-leave:ease-in"
      >
        <ul className="grid grid-cols-2 gap-0.5 p-2">
          {CATEGORIES.map((c) => (
            <li key={c.key}>
              <Headless.CloseButton
                as={NextLink}
                href={categoryHref(c.slug)}
                className="group/item flex gap-3 rounded-lg p-2.5 transition-colors duration-150 hover:bg-raised focus-visible:bg-raised focus-visible:outline-hidden"
              >
                <CategoryIcon
                  name={c.icon}
                  className="mt-0.5 size-[18px] shrink-0 text-fg-subtle transition-colors group-hover/item:text-accent-ink group-focus-visible/item:text-accent-ink"
                />
                <span className="min-w-0">
                  <span className="block text-sm/5 font-semibold text-fg">{c.plural}</span>
                  <span className="mt-0.5 block text-xs/[1.1rem] text-fg-subtle">{c.description}</span>
                </span>
              </Headless.CloseButton>
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between gap-4 border-t border-border bg-raised/60 px-4.5 py-3">
          <p className="text-xs text-fg-subtle">Specs and prices from several retailers per part.</p>
          <Headless.CloseButton
            as={NextLink}
            href="/compare"
            className="inline-flex shrink-0 items-center gap-1 rounded-md text-xs font-semibold text-accent-ink"
          >
            Compare parts
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </Headless.CloseButton>
        </div>
      </Headless.PopoverPanel>
    </Headless.Popover>
  )
}
