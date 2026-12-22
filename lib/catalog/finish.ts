/**
 * Cabinet finishes: which photo and colour a product shows for a chosen finish. The one rule for
 * every surface (build list, product page, shared builds, gallery, share image, room view, and
 * Convex queries), so they can't disagree.
 *
 * No finish chosen, or one the catalog no longer lists: the first finish (the most common one),
 * with the product's main photo when that finish has none. A chosen finish without a photo keeps
 * the main photo.
 */
export type Finish = {
  /** The maker's name for it: "Satin Black". */
  name: string
  /** Cabinet colour, "#rrggbb". */
  hex?: string
  imageUrl?: string
}

export type WithFinishes = {
  imageUrl?: string | null
  finishes?: readonly Finish[]
}

export type ResolvedFinish = {
  /** Null when the product has no finishes. */
  name: string | null
  hex: string | null
  imageUrl: string | null
}

const key = (name: string) => name.trim().toLowerCase()

/** The finish with this name, ignoring case; undefined when the product doesn't list it. */
export function findFinish(product: WithFinishes, name: string | null | undefined): Finish | undefined {
  if (!name) return undefined
  const k = key(name)
  return product.finishes?.find((f) => key(f.name) === k)
}

export function resolveFinish(product: WithFinishes, name?: string | null): ResolvedFinish {
  const finish = findFinish(product, name) ?? product.finishes?.[0]
  return {
    name: finish?.name ?? null,
    hex: finish?.hex ?? null,
    imageUrl: finish?.imageUrl ?? product.imageUrl ?? null,
  }
}

/** The finishes to choose from; empty when there is nothing to choose (none or one). */
export function finishChoices(product: WithFinishes): readonly Finish[] {
  const list = product.finishes ?? []
  return list.length > 1 ? list : []
}
