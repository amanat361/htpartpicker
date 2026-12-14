import { ArrowLeft, ArrowRight, ChevronRight } from 'lucide-react'
import NextLink from 'next/link'
import { CategoryIcon } from '@/components/shell/category-icon'
import type { Guide, RelatedPart } from '@/content/guides'
import { CATEGORY_BY_KEY } from '@/lib/catalog/categories'

/** Filtered part tables the guide points to. Flat rows, like the parts index. */
export function RelatedParts({ parts }: { parts: RelatedPart[] }) {
  if (parts.length === 0) return null
  return (
    <section aria-labelledby="related-parts" className="mt-14">
      <h2 id="related-parts" className="border-b border-border pb-2 text-sm/6 font-medium text-fg-subtle">
        Related parts
      </h2>
      <ul className="divide-y divide-border">
        {parts.map((p) => (
          <li key={p.href}>
            <NextLink
              href={p.href}
              className="group -mx-3 flex items-center gap-3.5 rounded-lg px-3 py-3.5 transition-colors duration-150 hover:bg-raised focus-visible:bg-raised"
            >
              <CategoryIcon
                name={CATEGORY_BY_KEY[p.category].icon}
                aria-hidden="true"
                className="size-5 shrink-0 text-fg-subtle transition-colors group-hover:text-accent-ink"
                strokeWidth={1.75}
              />
              <span className="min-w-0 flex-1 text-[15px]/6 font-medium text-fg">{p.label}</span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-subtle transition-colors group-hover:text-fg-muted" strokeWidth={1.75} />
            </NextLink>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Previous and next guide in reading order. */
export function GuidePager({ prev, next }: { prev?: Guide; next?: Guide }) {
  if (!prev && !next) return null
  const card =
    'group flex min-w-0 flex-col gap-1 rounded-xl border border-border bg-panel px-4 py-3.5 shadow-card transition-colors duration-150 hover:border-border-strong hover:bg-raised'
  return (
    <nav aria-label="More guides" className="mt-10 grid gap-3 sm:grid-cols-2">
      {prev ? (
        <NextLink href={`/guides/${prev.slug}`} className={card}>
          <span className="flex items-center gap-1.5 text-[13px]/5 text-fg-subtle">
            <ArrowLeft aria-hidden="true" className="size-3.5" strokeWidth={2} />
            Previous
          </span>
          <span className="text-[15px]/6 font-medium text-pretty text-fg">{prev.title}</span>
        </NextLink>
      ) : (
        <span className="hidden sm:block" />
      )}
      {next && (
        <NextLink href={`/guides/${next.slug}`} className={`${card} sm:items-end sm:text-right`}>
          <span className="flex items-center gap-1.5 text-[13px]/5 text-fg-subtle">
            Next
            <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={2} />
          </span>
          <span className="text-[15px]/6 font-medium text-pretty text-fg">{next.title}</span>
        </NextLink>
      )}
    </nav>
  )
}
