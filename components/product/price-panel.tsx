import { ExternalLink } from 'lucide-react'
import { AddToBuildButton } from '@/components/build/add-to-build'
import { cn } from '@/lib/ui/cn'
import { formatDate, formatPrice, pluralize } from '@/lib/ui/format'
import { asAddableProduct, soldAsOf, type PageProduct } from './types'

/** "per pair" / "each" for speakers, so a $400 pair never reads as $400 a speaker. */
function unitNote(p: PageProduct): string | null {
  const soldAs = soldAsOf(p)
  if (soldAs === 'pair') return 'per pair'
  if (soldAs === 'single') return 'each'
  return null
}

const MAX_CLAIMED_SAVINGS_PCT = 40

function MsrpDelta({ best, msrp, fromRetailer }: { best: number | null; msrp: number | null; fromRetailer: boolean }) {
  if (msrp === null) return null
  if (best === null || !fromRetailer) {
    return <p className="text-sm/6 text-fg-muted">MSRP. No retailer prices yet.</p>
  }
  const diff = msrp - best
  if (Math.abs(diff) < 1) {
    return (
      <p className="text-sm/6 text-fg-muted">
        At MSRP <span className="tabular-nums">({formatPrice(msrp, 'whole')})</span>
      </p>
    )
  }
  const pct = Math.round((Math.abs(diff) / msrp) * 100)
  // A gap this wide usually means the "MSRP" is a store's inflated compare-at price, not a deal
  // we can stand behind, so show the list price without a savings claim.
  if (diff > 0 && pct > MAX_CLAIMED_SAVINGS_PCT) {
    return (
      <p className="text-sm/6 text-fg-muted">
        <span className="tabular-nums">MSRP {formatPrice(msrp, 'whole')}</span>
      </p>
    )
  }
  return diff > 0 ? (
    <p className="text-sm/6 text-fg-muted">
      <span className="font-medium text-ok tabular-nums">
        {formatPrice(diff, 'whole')} below MSRP{pct >= 1 ? ` (${pct}%)` : ''}
      </span>{' '}
      <span className="tabular-nums">MSRP {formatPrice(msrp, 'whole')}</span>
    </p>
  ) : (
    <p className="text-sm/6 text-fg-muted">
      <span className="font-medium text-warn tabular-nums">{formatPrice(-diff, 'whole')} above MSRP</span>{' '}
      <span className="tabular-nums">MSRP {formatPrice(msrp, 'whole')}</span>
    </p>
  )
}

/**
 * The buy box: best price, MSRP difference, Add to build (the page's one primary action), then
 * every retailer price low to high with an outbound link, and when prices were checked.
 */
export function PricePanel({ product }: { product: PageProduct }) {
  const prices = product.prices // sorted low to high by the query
  const fromRetailer = prices.length > 0
  const best = product.bestPrice
  const note = unitNote(product)
  const checked = formatDate(product.priceCheckedAt)

  return (
    <section
      aria-labelledby="price-heading"
      className="rounded-xl border border-border bg-panel shadow-card"
    >
      <div className="p-4 sm:p-5">
        <h2 id="price-heading" className="sr-only">
          Price
        </h2>
        <div className="flex items-baseline gap-2">
          {best === null ? (
            <span className="text-2xl/9 font-semibold tracking-tight text-fg-muted">No price yet</span>
          ) : (
            <span className="text-3xl/9 font-semibold tracking-tight text-fg tabular-nums">
              {formatPrice(best, 'whole')}
            </span>
          )}
          {best !== null && note && <span className="text-sm text-fg-subtle">{note}</span>}
        </div>
        <div className="mt-1 min-h-6">
          {fromRetailer ? (
            <MsrpDelta best={best} msrp={product.msrp} fromRetailer />
          ) : product.msrp !== null ? (
            <MsrpDelta best={best} msrp={product.msrp} fromRetailer={false} />
          ) : (
            <p className="text-sm/6 text-fg-muted">No retailer or MSRP price yet.</p>
          )}
        </div>
        <AddToBuildButton product={asAddableProduct(product)} size="md" className="mt-4 w-full" />
      </div>

      {fromRetailer && (
        <div className="border-t border-border">
          <h3 className="px-4 pt-3 text-xs/5 font-medium text-fg-subtle sm:px-5">
            {pluralize(prices.length, 'retailer')}
          </h3>
          <ul className="px-1.5 pt-1 pb-1.5">
            {prices.map((p, i) => (
              <li key={`${p.retailer}-${i}`}>
                <a
                  href={p.url}
                  target="_blank"
                  rel="nofollow noopener sponsored"
                  className="group flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm/6 transition-colors duration-150 hover:bg-raised sm:px-3.5"
                >
                  <span className="min-w-0 flex-1 truncate text-fg">{p.retailer}</span>
                  {i === 0 && prices.length > 1 && <span className="sr-only">(lowest price)</span>}
                  <span
                    className={cn(
                      'shrink-0 tabular-nums',
                      i === 0 ? 'font-semibold text-fg' : 'text-fg-muted'
                    )}
                  >
                    {/* The retailer list is the one place with cents: it is what the checkout shows. */}
                    {formatPrice(p.price, 'cents')}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-fg-subtle transition-colors group-hover:text-accent-ink">
                    <span className="max-[380px]:sr-only">Go to store</span>
                    <ExternalLink aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
                    <span className="sr-only">(opens in a new tab)</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {checked && (
        <p className="border-t border-border px-4 py-2.5 text-xs/5 text-fg-subtle sm:px-5">Prices checked {checked}</p>
      )}
    </section>
  )
}
