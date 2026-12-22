import { breadcrumbJsonLd, JsonLd, pageMetadata, productJsonLd } from '@/lib/seo'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { PAGE_GRID, PAGE_WRAP } from '@/components/product/layout'
import { MobileBuyBar } from '@/components/product/mobile-buy-bar'
import { PricePanel } from '@/components/product/price-panel'
import { FinishProvider, ProductHero } from '@/components/product/finish'
import { Breadcrumb, ProductIdentity } from '@/components/product/product-overview'
import { ProductSkeleton } from '@/components/product/product-skeleton'
import { ReportMistake } from '@/components/product/report-mistake'
import { SimilarList } from '@/components/product/similar-list'
import { SpecSheet } from '@/components/product/spec-sheet'
import { toPageProduct, type FullProduct } from '@/components/product/types'
import { WithYourBuild } from '@/components/product/with-your-build'
import { CATEGORY_BY_KEY } from '@/lib/catalog/categories'
import { formatPrice } from '@/lib/ui/format'
import { getProduct, getProductPage } from './data'

type Props = { params: Promise<{ slug: string }> }

function describe(p: FullProduct): string {
  // Best retailer price when there is one ("From"), else the MSRP.
  const retail = p.bestPrice !== null
  const price = formatPrice(p.bestPrice ?? p.msrp, 'whole')
  const base = p.summary.trim()
  const tail = price ? ` ${retail ? 'From' : 'MSRP'} ${price}.` : ''
  const max = 158 - tail.length
  const body = base.length > max ? `${base.slice(0, max - 1).replace(/\s+\S*$/, '')}...` : base
  return `${body}${tail}`
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const p = await getProduct(slug)
  if (p === null) return { title: 'Part not found', robots: { index: false } }
  const title = `${p.name} specs and prices`
  const description = describe(p)
  // The share image is ./opengraph-image.tsx (photo or product art, specs, best price).
  return pageMetadata({ title, description, path: `/product/${p.slug}` })
}

async function ProductView({ params }: Props) {
  const { slug } = await params
  const data = await getProductPage(slug)
  if (data === null) notFound()

  const product = toPageProduct(data.product)
  const cat = CATEGORY_BY_KEY[product.category]

  return (
    <FinishProvider product={product}>
      <article className={PAGE_WRAP}>
        <JsonLd data={productJsonLd({ ...data.product, categoryLabel: CATEGORY_BY_KEY[data.product.category].label })} />
        <JsonLd
          data={breadcrumbJsonLd([
            { name: 'Parts', path: '/products' },
            { name: cat.plural, path: `/products/${cat.slug}` },
            { name: product.name, path: `/product/${data.product.slug}` },
          ])}
        />
        <Breadcrumb product={product} />

        <div className={PAGE_GRID}>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-8 lg:col-start-1 lg:row-start-1">
            <ProductHero product={product} />
            <ProductIdentity product={product} family={data.family} />
          </div>

          <aside
            aria-label="Price and compatibility"
            className="space-y-4 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:self-start"
          >
            <PricePanel product={product} />
            <WithYourBuild product={product} />
          </aside>

          <section aria-labelledby="specs-heading" className="min-w-0 lg:col-start-1">
            <div className="flex items-center justify-between gap-4">
              <h2 id="specs-heading" className="text-xl/8 font-semibold tracking-[-0.02em] text-fg">
                Specs
              </h2>
              <ReportMistake productId={data.product._id} name={product.name} />
            </div>
            <div className="mt-4">
              <SpecSheet product={data.product} />
            </div>
          </section>

          <section aria-labelledby="similar-heading" className="min-w-0 lg:col-start-1">
            <h2 id="similar-heading" className="text-xl/8 font-semibold tracking-[-0.02em] text-fg">
              Similar {cat.plural.replace(/^([A-Z])(?=[a-z])/, (c) => c.toLowerCase())}
            </h2>
            <div className="mt-3">
              <SimilarList items={data.similar} />
            </div>
          </section>
        </div>
        <MobileBuyBar product={product} />
      </article>
    </FinishProvider>
  )
}

/**
 * /product/[slug]. Params are read inside Suspense so the route keeps an App Shell (the
 * skeleton) for slugs that weren't prerendered; product data comes from the `use cache` reads
 * in ./data, so each slug is rendered once and served from the cache after that.
 */
export default function ProductPage({ params }: Props) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductView params={params} />
    </Suspense>
  )
}
