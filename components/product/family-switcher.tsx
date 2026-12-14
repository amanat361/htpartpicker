import NextLink from 'next/link'
import { SPEAKER_ROLE_LABEL } from '@/lib/catalog/categories'
import type { SpeakerRole } from '@/lib/catalog/types'
import { cn } from '@/lib/ui/cn'
import { formatNumber, formatPrice } from '@/lib/ui/format'
import type { LeanProduct } from './types'

const SIZE_KEY: Partial<Record<string, string>> = { tv: 'sizeIn', screen: 'diagonalIn', subwoofer: 'driverIn' }

type Segment = { slug: string; label: string; sub: string | null; title: string }

function sizeOf(p: LeanProduct, key: string): number | null {
  const v = (p.specs as Record<string, unknown>)[key]
  return typeof v === 'number' ? v : null
}

/**
 * How the family's members differ: by size when every member has a distinct size (TVs,
 * screens, sub driver sizes), otherwise by model number (a speaker series: tower, bookshelf,
 * center...).
 */
function segmentsFor(current: LeanProduct, family: LeanProduct[]): { heading: string; segments: Segment[] } {
  const key = SIZE_KEY[current.category]
  const sizes = key ? family.map((p) => sizeOf(p, key)) : []
  const bySize = key !== undefined && sizes.every((s) => s !== null) && new Set(sizes).size === family.length

  if (bySize) {
    return {
      heading: current.category === 'subwoofer' ? 'Driver size' : 'Size',
      segments: family.map((p, i) => ({
        slug: p.slug,
        label: `${formatNumber(sizes[i], 1)}"`,
        sub: formatPrice(p.bestPrice, 'whole'),
        title: p.name,
      })),
    }
  }
  return {
    heading: 'In this series',
    segments: family.map((p) => {
      const role = (p.specs as Record<string, unknown>).role
      const roleLabel = typeof role === 'string' ? (SPEAKER_ROLE_LABEL[role as SpeakerRole] ?? null) : null
      return { slug: p.slug, label: p.model, sub: roleLabel ?? formatPrice(p.bestPrice, 'whole'), title: p.name }
    }),
  }
}

/** Sizes or models of the same family as a segmented control of links to each sibling page. */
export function FamilySwitcher({ current, family }: { current: LeanProduct; family: LeanProduct[] }) {
  if (family.length < 2 || !family.some((p) => p.slug === current.slug)) return null
  const { heading, segments } = segmentsFor(current, family)

  return (
    <nav aria-labelledby="family-heading">
      <h2 id="family-heading" className="text-xs/5 font-medium text-fg-subtle">
        {heading}
      </h2>
      <ul className="mt-1.5 inline-flex max-w-full flex-wrap gap-1 rounded-lg border border-border bg-panel p-1 shadow-card">
        {segments.map((s) => {
          const active = s.slug === current.slug
          return (
            <li key={s.slug} className="min-w-0">
              <NextLink
                href={`/product/${s.slug}`}
                prefetch={true}
                scroll={false}
                aria-current={active ? 'page' : undefined}
                title={s.title}
                className={cn(
                  'flex min-w-14 flex-col items-center rounded-md px-2.5 py-1 text-center transition-colors duration-150',
                  active ? 'bg-accent-soft text-accent-ink' : 'text-fg hover:bg-raised'
                )}
              >
                <span className="max-w-40 truncate text-sm/5 font-medium tabular-nums">{s.label}</span>
                {s.sub && (
                  <span
                    className={cn(
                      'max-w-40 truncate text-[11px]/4 tabular-nums',
                      active ? 'text-accent-ink/80' : 'text-fg-subtle'
                    )}
                  >
                    {s.sub}
                  </span>
                )}
              </NextLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
