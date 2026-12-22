'use client'

import { Search } from 'lucide-react'
import { useCommandPalette } from '@/components/ui/command-palette'

/** Looks like a search field, opens the site search. */
export function PartSearch() {
  const palette = useCommandPalette()
  return (
    <button
      type="button"
      onClick={palette.open}
      className="flex h-13 w-full max-w-md items-center gap-3 rounded-xl bg-panel px-4 text-left text-base/6 text-fg-subtle shadow-card ring-1 ring-border-strong transition-shadow duration-150 hover:ring-fg/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <Search aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.75} />
      Try “LG C3” or “KEF Q350”
    </button>
  )
}
