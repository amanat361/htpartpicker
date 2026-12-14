/** Prices and quantities for build lines. */
import type { BuildLine, Product } from "../compat/types";

/** Best street price, else MSRP, else null. */
export function priceOf(product: Pick<Product, "bestPrice" | "msrp">): number | null {
  const p = product.bestPrice ?? product.msrp;
  return typeof p === "number" && Number.isFinite(p) ? p : null;
}

/**
 * Sellable units to buy for a line: pair-priced speakers cover two speakers
 * per unit (3 speakers of a pair product = 2 pairs).
 */
export function lineUnits(line: BuildLine): number {
  const qty = Math.max(0, Math.floor(line.qty));
  if (line.product.category === "speaker" && line.product.specs.soldAs === "pair") {
    return Math.ceil(qty / 2);
  }
  return qty;
}

/** Cost of a line, or null when the product has no price. */
export function lineCost(line: BuildLine): number | null {
  const price = priceOf(line.product);
  return price === null ? null : price * lineUnits(line);
}
