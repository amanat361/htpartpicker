/** Test-only: the researched catalog (data/catalog) as recommender input. */
import { loadCatalog } from "../../scripts/catalog-files";
import { computeBestPrice } from "../catalog/types";
import type { GuidedProduct } from "./types";

export async function loadGuidedCatalog(): Promise<GuidedProduct[]> {
  const { products } = await loadCatalog();
  return products.map((p) => ({
    _id: p.slug,
    slug: p.slug,
    category: p.category,
    brand: p.brand,
    model: p.model,
    name: p.name,
    family: p.family,
    msrp: p.msrp,
    bestPrice: computeBestPrice(p),
    priceCount: p.prices.length,
    specs: p.specs as Record<string, unknown>,
  }));
}
