/** The 3D recipes for some products: /api/models?slugs=a,b. Products without one are left out and the browser draws them from their specs. */
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { Recipe } from '@/lib/room3d/recipe'

const MAX = 40

// Read, not imported: it is megabytes of JSON that neither the bundler nor the type checker should chew on.
let models: Promise<Record<string, Recipe>> | null = null
const load = () =>
  (models ??= readFile(path.join(process.cwd(), 'lib/room3d/compiled.json'), 'utf8')
    .then((s) => JSON.parse(s) as Record<string, Recipe>)
    .catch((e: unknown) => {
      models = null
      throw e
    }))

export async function GET(req: Request) {
  const slugs = (new URL(req.url).searchParams.get('slugs') ?? '').split(',').filter(Boolean).slice(0, MAX)
  let all: Record<string, Recipe>
  try {
    all = await load()
  } catch {
    return Response.json({ error: 'No models. Run `bun run models`.' }, { status: 503 })
  }
  const out: Record<string, Recipe> = {}
  for (const s of slugs) if (Object.hasOwn(all, s)) out[s] = all[s]!
  return Response.json(out, { headers: { 'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400' } })
}
