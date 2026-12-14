import { ChevronRight, ExternalLink } from 'lucide-react'
import NextLink from 'next/link'
import { ProductImage } from '@/components/browse/product-image'
import { Badge } from '@/components/catalyst/badge'
import { categoryHref } from '@/components/shell/nav'
import { CATEGORY_BY_KEY } from '@/lib/catalog/categories'
import type { Tier } from '@/lib/catalog/types'
import { FamilySwitcher } from './family-switcher'
import type { LeanProduct, PageProduct } from './types'

export const TIER_LABEL: Record<Tier, string> = {
  budget: 'Budget',
  mid: 'Mid-range',
  premium: 'Premium',
  flagship: 'Flagship',
}

export function Breadcrumb({ product }: { product: Pick<PageProduct, 'category' | 'name'> }) {
  const cat = CATEGORY_BY_KEY[product.category]
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-sm/6 text-fg-muted">
        <li className="shrink-0">
          <NextLink href="/products" className="rounded-sm transition-colors hover:text-fg">
            Parts
          </NextLink>
        </li>
        <li aria-hidden="true" className="shrink-0">
          <ChevronRight className="size-3.5 text-fg-subtle" />
        </li>
        <li className="shrink-0">
          <NextLink href={categoryHref(cat.slug)} className="rounded-sm transition-colors hover:text-fg">
            {cat.plural}
          </NextLink>
        </li>
        <li aria-hidden="true" className="shrink-0 max-sm:hidden">
          <ChevronRight className="size-3.5 text-fg-subtle" />
        </li>
        <li aria-current="page" className="min-w-0 truncate text-fg-subtle max-sm:sr-only">
          {product.name}
        </li>
      </ol>
    </nav>
  )
}

/** Large product image on a quiet panel. */
export function ProductHero({ product }: { product: PageProduct }) {
  return (
    <div className="aspect-[4/3] rounded-lg shadow-card">
      <ProductImage
        src={product.imageUrl}
        alt={product.name}
        category={product.category}
        specs={product.specs}
        size="fill"
        priority
        className="sm:p-10"
      />
    </div>
  )
}

/** Brand, name, model, tier and year; summary; highlights; family switcher; manufacturer link. */
export function ProductIdentity({ product, family }: { product: PageProduct; family: LeanProduct[] }) {
  return (
    <div className="min-w-0">
      <p className="text-sm/6 font-medium text-fg-muted">{product.brand}</p>
      <h1 className="mt-0.5 text-[1.75rem]/[1.15] font-semibold tracking-[-0.025em] text-pretty text-fg sm:text-[2rem]/[1.12]">
        {product.name}
      </h1>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm/6">
        <span className="font-mono text-[0.9em] break-all text-fg-muted">{product.model}</span>
        <Badge>{TIER_LABEL[product.tier]}</Badge>
        {product.releaseYear !== null && (
          <span className="text-fg-subtle tabular-nums">Released {product.releaseYear}</span>
        )}
      </div>

      <p className="mt-5 max-w-prose text-base/7 text-pretty text-fg">{product.summary}</p>

      {product.highlights.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {product.highlights.map((h) => (
            <li key={h} className="flex gap-2.5 text-sm/6 text-fg-muted">
              {/* A neutral bullet: highlights are facts, and a check mark would read as an endorsement. */}
              <span aria-hidden="true" className="mt-[0.6875rem] size-1 shrink-0 rounded-full bg-fg-subtle" />
              <span className="min-w-0">{h}</span>
            </li>
          ))}
        </ul>
      )}

      {family.length > 1 && (
        <div className="mt-6">
          <FamilySwitcher current={product} family={family} />
        </div>
      )}

      {product.productUrl && (
        <a
          href={product.productUrl}
          target="_blank"
          rel="noopener"
          className="mt-6 inline-flex items-center gap-1.5 rounded-sm text-sm/6 font-medium text-fg-muted transition-colors hover:text-fg"
        >
          {product.brand} product page
          <ExternalLink aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      )}
    </div>
  )
}
