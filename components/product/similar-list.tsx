import { ChevronRight } from 'lucide-react'
import NextLink from 'next/link'
import { ProductImage } from '@/components/browse/product-image'
import { COLUMNS, SPEAKER_ROLE_LABEL, getField, type Column } from '@/lib/catalog/categories'
import { projectorResolution } from '@/lib/catalog/display'
import type { SpeakerRole } from '@/lib/catalog/types'
import { formatHz, formatNumber, formatPrice } from '@/lib/ui/format'
import type { LeanProduct } from './types'

/** One short spec value as plain text, for the compact similar list ("65 in", "OLED"). */
function columnText(col: Column, row: LeanProduct): string | null {
  const raw = getField(row, col.key)
  switch (col.format) {
    case 'int':
    case 'decimal': {
      if (typeof raw !== 'number') return null
      const n = formatNumber(raw, col.format === 'int' ? 0 : (col.decimals ?? 1))
      return col.unit ? `${n} ${col.unit}` : n
    }
    case 'text':
    case 'mono':
      if (typeof raw !== 'string') return null
      if (col.key === 'specs.role') return SPEAKER_ROLE_LABEL[raw as SpeakerRole] ?? raw
      return raw
    case 'bool':
      return raw === true ? col.label : null
    case 'projectorRes':
      return projectorResolution(row.specs)
    case 'list':
      return Array.isArray(raw) && raw.length > 0 ? raw.join(', ') : null
    case 'throw': {
      const lo = getField(row, 'specs.throwRatioMin')
      return typeof lo === 'number' ? `${formatNumber(lo)}:1 throw` : null
    }
    case 'freqRange': {
      const lo = formatHz(getField(row, 'specs.freqLowHz') as number | null)
      return lo ? `Down to ${lo.value} ${lo.unit}` : null
    }
    case 'powerRange': {
      const hi = getField(row, 'specs.powerMaxW')
      return typeof hi === 'number' ? `Up to ${formatNumber(hi, 0)} W` : null
    }
    case 'price':
      return typeof raw === 'number' ? formatPrice(raw, 'whole') : null
  }
}

function keySpecs(row: LeanProduct): string {
  const cols = COLUMNS[row.category].filter((c) => c.mobile)
  return cols
    .map((c) => columnText(c, row))
    .filter((x): x is string => x !== null)
    .slice(0, 3)
    .join(' · ')
}

/** A compact, flat list of comparable products: thumbnail, name, key specs, price. */
export function SimilarList({ items }: { items: LeanProduct[] }) {
  if (items.length === 0) {
    return <p className="py-6 text-sm/6 text-fg-muted">Nothing close to this one in the catalog yet.</p>
  }
  return (
    <ul className="-mx-2 sm:-mx-3">
      {items.map((p) => {
        const specs = keySpecs(p)
        const soldAs = p.category === 'speaker' ? (p.specs as Record<string, unknown>).soldAs : null
        return (
          <li key={p._id} className="border-t border-border first:border-t-0">
            <NextLink
              href={`/product/${p.slug}`}
              className="group flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors duration-150 hover:bg-raised sm:gap-4 sm:px-3"
            >
              <ProductImage src={p.imageUrl} alt="" category={p.category} specs={p.specs} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm/5 font-medium text-fg">{p.name}</span>
                {specs && <span className="mt-0.5 block truncate text-xs/5 text-fg-muted tabular-nums">{specs}</span>}
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-sm/5 font-medium text-fg tabular-nums">
                  {formatPrice(p.bestPrice, 'whole') ?? <span className="font-normal text-fg-subtle">No price</span>}
                </span>
                {p.bestPrice !== null && (soldAs === 'pair' || soldAs === 'single') && (
                  <span className="block text-[11px]/4 text-fg-subtle">{soldAs === 'pair' ? 'per pair' : 'each'}</span>
                )}
              </span>
              <ChevronRight
                aria-hidden="true"
                className="size-4 shrink-0 text-fg-subtle transition-colors group-hover:text-fg-muted max-sm:hidden"
              />
            </NextLink>
          </li>
        )
      })}
    </ul>
  )
}
