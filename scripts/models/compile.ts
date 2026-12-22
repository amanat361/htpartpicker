/** Every product's finished recipe in one file for the site: `bun run models`. Run it after changing data/models, data/photos or data/catalog. */
import { loadAll, modelFor, ROOT } from './load'

const all = await loadAll()
const out: Record<string, unknown> = {}
const count: Record<string, number> = {}
for (const slug of [...all.rows.keys()].sort()) {
  const m = modelFor(slug, all)
  out[slug] = m.recipe
  count[m.level] = (count[m.level] ?? 0) + 1
}
const text = JSON.stringify(out, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)).replaceAll('},"', '},\n"')
await Bun.write(`${ROOT}lib/room3d/compiled.json`, text + '\n')
for (const p of all.problems) console.warn(p)
console.log(`${Object.keys(out).length} models, ${(text.length / 1e6).toFixed(1)} MB:`, count)
