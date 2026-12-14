'use client'

import { ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/ui/cn'

type Section = { id: string; title: string }

/**
 * "On this page" for wide screens. Highlights the section whose heading most recently passed
 * the top fifth of the viewport. Renders the full list on the server, so nothing pops in.
 */
export function TableOfContents({ sections }: { sections: Section[] }) {
  const [active, setActive] = useState<string | null>(null)

  useEffect(() => {
    const headings = sections.map((s) => document.getElementById(s.id)).filter((el): el is HTMLElement => el !== null)
    if (headings.length === 0) return
    const update = () => {
      const line = window.innerHeight * 0.2
      let current: string | null = null
      for (const h of headings) {
        if (h.getBoundingClientRect().top - line <= 0) current = h.id
        else break
      }
      setActive(current)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [sections])

  if (sections.length === 0) return null

  return (
    <nav aria-labelledby="toc-heading">
      <h2 id="toc-heading" className="text-[13px]/5 font-medium text-fg-subtle">
        On this page
      </h2>
      <ul className="mt-3 space-y-0.5 border-l border-border">
        {sections.map((s) => {
          const on = s.id === active
          return (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                aria-current={on ? 'location' : undefined}
                className={cn(
                  '-ml-px block border-l py-1 pl-3.5 text-[13px]/5 text-pretty transition-colors duration-150',
                  on ? 'border-accent text-fg' : 'border-transparent text-fg-muted hover:border-border-strong hover:text-fg'
                )}
              >
                {s.title}
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** "On this page" for phones and tablets: collapsed above the article, closes after a jump. */
export function MobileToc({ sections }: { sections: Section[] }) {
  const ref = useRef<HTMLDetailsElement>(null)
  if (sections.length === 0) return null
  return (
    <details ref={ref} className="group mt-6 rounded-xl border border-border bg-panel shadow-card lg:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between rounded-xl px-4 py-3 text-sm/6 font-medium text-fg [&::-webkit-details-marker]:hidden">
        On this page
        <ChevronDown aria-hidden="true" className="size-4 text-fg-subtle transition-transform duration-200 group-open:rotate-180" strokeWidth={1.75} />
      </summary>
      <ul className="border-t border-border px-4 py-2">
        {sections.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              onClick={() => {
                if (ref.current) ref.current.open = false
              }}
              className="block rounded-sm py-1.5 text-sm/6 text-fg-muted transition-colors hover:text-fg"
            >
              {s.title}
            </a>
          </li>
        ))}
      </ul>
    </details>
  )
}
