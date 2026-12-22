/** Everything a model needs, from disk: catalog rows, sizes from data/photos, recipes from data/models. */
import { readdir } from 'node:fs/promises'
import type { Model, Recipe, RecipeEntry } from '../../lib/room3d/recipe'
import { expand, fromSpecs, scaleRecipe, siblingOf, sizeOf, type Dims, type ModelProduct } from '../../lib/room3d/resolve'

export const ROOT = new URL('../..', import.meta.url).pathname
type Row = ModelProduct & { imageUrl: string | null }
export type PhotoEntry = { imageUrl?: string | null; finishes?: { name: string; hex?: string | null; imageUrl?: string | null }[]; dims?: Dims }

async function jsonDir<T>(dir: string): Promise<{ file: string; data: T }[]> {
  const files = (await readdir(`${ROOT}${dir}`)).filter((f) => f.endsWith('.json')).sort()
  const out: { file: string; data: T }[] = []
  for (const file of files) {
    try {
      out.push({ file, data: (await Bun.file(`${ROOT}${dir}/${file}`).json()) as T })
    } catch (e) {
      console.warn(`${dir}/${file}: ${(e as Error).message}`) // someone may be saving it right now
    }
  }
  return out
}

export async function loadAll() {
  const rows = new Map<string, Row>()
  for (const { data } of await jsonDir<Row[] | { products: Row[] }>('data/catalog')) for (const p of Array.isArray(data) ? data : data.products) if (!rows.has(p.slug)) rows.set(p.slug, p)
  const photos: Record<string, PhotoEntry> = {}
  for (const { data } of await jsonDir<Record<string, PhotoEntry>>('data/photos')) Object.assign(photos, data)
  const entries: Record<string, RecipeEntry> = {}
  const problems: string[] = []
  for (const { file, data } of await jsonDir<Record<string, RecipeEntry>>('data/models'))
    for (const [slug, e] of Object.entries(data)) {
      if (slug.startsWith('_')) { entries[slug] = e; continue } // shared drawings, only for `like`
      if (entries[slug]) problems.push(`${slug}: drawn twice (again in ${file})`)
      if (!rows.has(slug)) problems.push(`${slug}: not in the catalog (${file})`)
      entries[slug] = e
    }
  return { rows, photos, entries, problems }
}

export type Loaded = Awaited<ReturnType<typeof loadAll>>

/** The model each product gets, and how sure it is. */
export function modelFor(slug: string, { rows, photos, entries }: Loaded): Model {
  const p = rows.get(slug)
  if (!p) throw new Error(`${slug}: not in the catalog`)
  const size = sizeOf(p, photos[slug]?.dims)
  const own = expand(slug, entries, p.category === 'screen' || p.category === 'tv' ? undefined : size)
  if (own) return { recipe: withPhotoFinishes(own, photos[slug]), level: 'own' }
  if (!['tv', 'screen'].includes(p.category)) {
    const drawn = Object.keys(entries).flatMap((s) => rows.get(s) ?? [])
    const near = siblingOf(p, drawn, size, (s) => expand(s, entries, sizeOf(rows.get(s)!, photos[s]?.dims))!.size)
    if (near) return { recipe: withPhotoFinishes(scaleRecipe(expand(near, entries, sizeOf(rows.get(near)!, photos[near]?.dims))!, size), photos[slug]), level: 'sibling' }
  }
  const m = fromSpecs(p, photos[slug]?.dims)
  return { ...m, recipe: withPhotoFinishes(m.recipe, photos[slug]) }
}

const fold = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '')
const WOODY = /walnut|oak|cherry|mahogany|rosewood|wood|ash|vinyl|birch|maple|teak|ebony|espresso|veneer/i

/** Finishes the photo research found but the drawing doesn't have yet, from their name and color. */
function withPhotoFinishes(r: Recipe, photo: PhotoEntry | undefined): Recipe {
  const have = r.finishes ?? []
  const extra = (photo?.finishes ?? []).filter((f) => !have.some((h) => fold(h.name) === fold(f.name)))
  if (extra.length === 0) return r
  const base = have[0]
  return {
    ...r,
    finishes: [
      ...have,
      ...extra.map((f) => {
        const surface = /gloss|lacquer|piano/i.test(f.name) ? 'gloss' : WOODY.test(f.name) ? 'wood' : 'satin'
        return { ...base, name: f.name, cab: f.hex && /^#[0-9a-f]{6}$/i.test(f.hex) ? `${f.hex.toLowerCase()} ${surface}` : /white/i.test(f.name) ? 'satin-white' : /walnut/i.test(f.name) ? 'walnut' : (base?.cab ?? 'black-ash') }
      }),
    ],
  }
}
