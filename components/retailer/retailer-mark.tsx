'use client'

import { ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/ui/cn'
import { formatPrice } from '@/lib/ui/format'
import { monogram, retailerInfo, type RetailerInfo } from './retailer'

const SIZES = {
  xs: 'size-4 rounded-[0.25rem] text-[8px]',
  sm: 'size-5 rounded-[0.3125rem] text-[9px]',
  md: 'size-7 rounded-md text-[11px]',
  lg: 'size-9 rounded-lg text-xs',
} as const

export type MarkSize = keyof typeof SIZES

/**
 * A store's own icon on a white tile with a hairline ring (marks are drawn for white, so the tile
 * stays white in both themes). Falls back to a monogram when there is no mark or it fails to load.
 */
export function RetailerMark({
  info,
  size = 'md',
  className,
}: {
  info: Pick<RetailerInfo, 'name' | 'markSrc'>
  size?: MarkSize
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  const showImg = info.markSrc && !failed
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden ring-1 ring-black/8 ring-inset',
        showImg ? 'bg-white' : 'bg-raised font-semibold tracking-tight text-fg-muted ring-border',
        SIZES[size],
        className
      )}
    >
      {showImg ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={info.markSrc as string}
          alt=""
          width={64}
          height={64}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="size-full object-contain"
        />
      ) : (
        monogram(info.name)
      )}
    </span>
  )
}

/** Mark and name inline, for a row cell or a caption ("Abt", "Klipsch direct"). */
export function RetailerName({
  retailer,
  url,
  brand,
  size = 'sm',
  className,
  showNote = false,
}: {
  retailer: string
  url?: string | null
  brand?: string
  size?: MarkSize
  className?: string
  showNote?: boolean
}) {
  const info = retailerInfo(retailer, url, brand)
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-2', className)}>
      <RetailerMark info={info} size={size} />
      <span className="min-w-0 truncate">
        {info.name}
        {showNote && info.note && <span className="ml-1.5 text-fg-subtle">{info.note}</span>}
      </span>
    </span>
  )
}

export type Offer = { retailer: string; price: number; url: string }

/**
 * Sourced offers, cheapest first: each row is a link to the store with its mark, name, price and an
 * outbound icon. The cheapest is set in the strong weight. Rows align on one grid, so prices line up.
 */
export function OfferList({
  offers,
  brand,
  className,
  limit,
}: {
  offers: readonly Offer[]
  /** Names "Manufacturer" offers after the brand. */
  brand?: string
  className?: string
  limit?: number
}) {
  const shown = limit ? offers.slice(0, limit) : offers
  const min = Math.min(...offers.map((o) => o.price))
  // Name a single cheapest store only when it really is cheaper than the rest.
  const soleBest = offers.length > 1 && offers.filter((o) => o.price === min).length === 1
  return (
    <ul className={cn('divide-y divide-border', className)}>
      {shown.map((o, i) => {
        const info = retailerInfo(o.retailer, o.url, brand)
        const cheapest = o.price === min
        const best = soleBest && cheapest
        return (
          <li key={`${o.retailer}-${i}`}>
            <a
              href={o.url}
              target="_blank"
              rel="nofollow noopener sponsored"
              className="group flex min-h-12 items-center gap-3 py-2.5 text-sm/5 outline-offset-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent"
            >
              <RetailerMark info={info} size="md" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-fg group-hover:underline group-hover:decoration-fg-subtle group-hover:underline-offset-2">
                  {info.name}
                </span>
                {(info.direct || info.note || best) && (
                  <span className="block truncate text-xs/4 text-fg-subtle">
                    {best ? 'Lowest price' : info.direct ? 'Sold by the brand' : info.note}
                  </span>
                )}
              </span>
              <span className={cn('shrink-0 tabular-nums', cheapest ? 'font-semibold text-fg' : 'text-fg-muted')}>
                {/* Cents here: it is what the checkout shows. */}
                {formatPrice(o.price, 'cents')}
              </span>
              <ExternalLink
                aria-hidden="true"
                className="size-4 shrink-0 text-fg-subtle transition-colors group-hover:text-accent-ink"
                strokeWidth={1.75}
              />
              <span className="sr-only">(opens {info.name} in a new tab)</span>
            </a>
          </li>
        )
      })}
    </ul>
  )
}

/** Up to three overlapping marks, for a compact "sold at" hint in a table row. */
export function RetailerStack({
  offers,
  brand,
  max = 3,
  className,
}: {
  offers: readonly Pick<Offer, 'retailer' | 'url'>[]
  brand?: string
  max?: number
  className?: string
}) {
  const shown = offers.slice(0, max)
  return (
    <span className={cn('inline-flex items-center', className)}>
      {shown.map((o, i) => (
        <RetailerMark
          key={`${o.retailer}-${i}`}
          info={retailerInfo(o.retailer, o.url, brand)}
          size="xs"
          className={cn('ring-2 ring-bg', i > 0 && '-ml-1')}
        />
      ))}
    </span>
  )
}
