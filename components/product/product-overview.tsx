import { ChevronRight, ExternalLink } from 'lucide-react'
import NextLink from 'next/link'
import { ProductImage } from '@/components/browse/product-image'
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
    <div className="aspect-[4/3] overflow-hidden rounded-2xl shadow-card">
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
      <p className="text-sm/6 font-semibold text-accent-ink">{product.brand}</p>
      <h1 className="mt-1 text-3xl/[1.12] font-semibold tracking-[-0.03em] text-pretty text-fg sm:text-[2.25rem]/[1.1]">
        {product.name}
      </h1>
      <dl className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm/6 text-fg-muted">
        <dt className="sr-only">Model</dt>
        <dd className="font-mono text-[0.9em] break-all">{product.model}</dd>
        <dt className="sr-only">Tier</dt>
        <dd className="before:mr-2 before:text-fg-subtle before:content-['·']">{TIER_LABEL[product.tier]}</dd>
        {product.releaseYear !== null && (
          <>
            <dt className="sr-only">Released</dt>
            <dd className="tabular-nums before:mr-2 before:text-fg-subtle before:content-['·']">{product.releaseYear}</dd>
          </>
        )}
      </dl>

      <p className="mt-5 max-w-prose text-base/7 text-pretty text-fg-muted">{product.summary}</p>

      {product.highlights.length > 0 && (
        <ul className="mt-5 space-y-2 border-t border-border pt-5">
          {product.highlights.map((h) => (
            <li key={h} className="flex gap-2.5 text-sm/6 text-fg-muted">
              {/* A neutral bullet: highlights are facts, and a check mark would read as an endorsement. */}
              <span aria-hidden="true" className="mt-[0.6875rem] size-1 shrink-0 rounded-full bg-fg-subtle" />
              <span className="min-w-0 text-fg">{h}</span>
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
