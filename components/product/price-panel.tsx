import { AddToBuildButton } from '@/components/build/add-to-build'
import { OfferList } from '@/components/retailer/retailer-mark'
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
 * every store that sells it, cheapest first, each with its own mark and an outbound link. A part
 * without a store price (usually an older model) still gets Add, with a line saying why it has no
 * price, so people can plan around gear they already own.
 */
export function PricePanel({ product }: { product: PageProduct }) {
  const prices = product.prices // sorted low to high by the query
  const fromRetailer = prices.length > 0
  const best = product.bestPrice
  const note = unitNote(product)
  const checked = formatDate(product.priceCheckedAt)

  return (
    <section id="buy-box" aria-labelledby="price-heading" className="overflow-hidden rounded-2xl bg-panel shadow-card ring-1 ring-border">
      <div className="p-5 sm:p-6">
        <h2 id="price-heading" className="sr-only">
          Price
        </h2>
        {fromRetailer && best !== null ? (
          <>
            <p className="text-sm/6 font-medium text-fg-muted">
              {prices.length > 1 ? `Lowest of ${pluralize(prices.length, 'store')}` : 'Store price'}
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-4xl/10 font-semibold tracking-[-0.02em] text-fg tabular-nums">{formatPrice(best, 'whole')}</span>
              {note && <span className="text-sm text-fg-subtle">{note}</span>}
            </div>
            <div className="mt-1 min-h-6">
              <MsrpDelta best={best} msrp={product.msrp} fromRetailer />
            </div>
          </>
        ) : (
          <>
            <p className="text-sm/6 font-medium text-fg-muted">No store price</p>
            <p className="mt-1 text-2xl/8 font-semibold tracking-[-0.02em] text-fg tabular-nums">
              {product.msrp !== null ? (
                <>
                  {formatPrice(product.msrp, 'whole')}
                  <span className="ml-2 text-sm font-normal tracking-normal text-fg-subtle">MSRP{note ? `, ${note}` : ''}</span>
                </>
              ) : (
                'Price unavailable'
              )}
            </p>
            <p className="mt-2 text-sm/6 text-pretty text-fg-muted">
              {product.releaseYear !== null ? `Released ${product.releaseYear}. ` : ''}
              We don’t have a current offer for this model.
              Add it to plan around gear you own.
            </p>
          </>
        )}
        <AddToBuildButton product={asAddableProduct(product)} size="md" className="mt-5 w-full" />
      </div>

      {fromRetailer && (
        <div className="border-t border-border px-5 pt-4 pb-1 sm:px-6">
          <h3 className="text-sm/6 font-semibold text-fg">Where to buy</h3>
          <OfferList offers={prices} brand={product.brand} className="mt-1" />
        </div>
      )}

      {checked && (
        <p className="border-t border-border bg-raised/50 px-5 py-3 text-xs/5 text-fg-subtle sm:px-6">Prices checked {checked}</p>
      )}
    </section>
  )
}
