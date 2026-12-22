/**
 * Metadata and structured-data helpers, so every page states its canonical URL, its share title
 * and description the same way.
 *
 * Why pages need pageMetadata: Next resolves `openGraph` and `twitter` as whole objects and only
 * fills their title and description from the page's when they're missing. A page that sets just
 * `title` and `description` shares with whatever og:url the nearest layout set (none now, see
 * app/layout.tsx) and has no canonical, so filter and sort query strings (/products/tvs?size=77-)
 * are indexed as separate pages. Social images come from the segment's opengraph-image file; leave
 * `images` out so it applies.
 */
import type { Metadata } from 'next'
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from './site'

type PageMeta = {
  /** Page title; the root template adds " · HT Part Picker". */
  title: string
  description: string
  /** Path without query string, e.g. "/products/tvs". Becomes the canonical URL and og:url. */
  path: string
  /** og:type: "article" for guides and published builds. */
  type?: 'website' | 'article'
  /** Keep the page out of search results (it's still shareable). Default false. */
  noindex?: boolean
  /** Extra Open Graph fields, e.g. { modifiedTime } for articles. */
  openGraph?: Metadata['openGraph']
}

/** One page's metadata: title, description, canonical, Open Graph and the large Twitter card. */
export function pageMetadata({ title, description, path, type = 'website', noindex = false, openGraph }: PageMeta): Metadata {
  // og:site_name carries the brand (Slack and iMessage print it above the title), so no suffix.
  const shareTitle = title
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { ...openGraph, type, title: shareTitle, description, url: path, siteName: SITE_NAME, locale: 'en_US' } as Metadata['openGraph'],
    twitter: { card: 'summary_large_image', title: shareTitle, description },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  }
}

/** An absolute URL on the site, for JSON-LD (which doesn't resolve against metadataBase). */
export function absoluteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path
  return `${SITE_URL}${path === '/' ? '' : path.startsWith('/') ? path : `/${path}`}`
}

/** A JSON-LD script. `<` is escaped so a product name can't close the tag. */
export function JsonLd({ data }: { data: object | object[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
}

/** The site itself, for the root layout: lets search engines show the site name, not the domain. */
export function siteJsonLd() {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      alternateName: 'HTPartPicker',
      description: SITE_DESCRIPTION,
      inLanguage: 'en-US',
      publisher: { '@id': `${SITE_URL}/#organization` },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: absoluteUrl('/icon-512.png'),
    },
  ]
}

/** Breadcrumbs as BreadcrumbList: [{ name: 'TVs', path: '/products/tvs' }, ...], home first. */
export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: absoluteUrl(it.path) })),
  }
}

type ProductLd = {
  slug: string
  name: string
  brand: string
  model?: string | null
  categoryLabel: string
  summary: string
  imageUrl: string | null
  prices: { price: number; retailer: string; url?: string | null }[]
  msrp: number | null
}

/** Only observed retailer prices are offers. MSRP is a reference price. */
export function productJsonLd(p: ProductLd) {
  const url = absoluteUrl(`/product/${p.slug}`)
  const prices = p.prices.map((x) => x.price).filter((x) => Number.isFinite(x) && x > 0)
  const offers =
    prices.length > 0
      ? {
          '@type': 'AggregateOffer',
          priceCurrency: 'USD',
          lowPrice: Math.min(...prices),
          highPrice: Math.max(...prices),
          offerCount: prices.length,
          url,
        }
      : undefined
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${url}#product`,
    url,
    name: p.name,
    brand: { '@type': 'Brand', name: p.brand },
    ...(p.model ? { mpn: p.model, model: p.model } : {}),
    category: p.categoryLabel,
    description: p.summary,
    ...(p.imageUrl ? { image: [p.imageUrl] } : {}),
    ...(offers ? { offers } : {}),
  }
}
