/**
 * The 3D models the live room uses, written out for Blender: every product on the homepage.
 *
 *   bun scripts/scene/models.ts   # data/scene-renders/models.json, read by scripts/scene/parts.py
 */
import { mkdir } from 'node:fs/promises'
import * as THREE from 'three'
import landing from '../../data/landing.json'
import { hasBuiltInHeight } from '../../lib/catalog/layout'
import { buildModel } from '../../lib/room3d/build'
import type { Materials } from '../../lib/room3d/materials'
import { loadAll, modelFor, ROOT } from '../models/load'

const all = await loadAll()
const b64 = (a: ArrayLike<number>) => Buffer.from(new Float32Array(a).buffer).toString('base64')
const out: Record<string, unknown> = {}

/** No browser here: materials carry only their key, and lettering its words, for Blender to set. */
const mats = {
  screen: Object.assign(new THREE.MeshBasicMaterial(), { userData: { key: 'screen' } }),
  get: (key: string) => Object.assign(new THREE.MeshBasicMaterial(), { userData: { key } }),
  label: (text: string, color: string, weight: number) => ({ material: Object.assign(new THREE.MeshBasicMaterial(), { userData: { text, color, weight } }), aspect: 1 }),
} as unknown as Materials

for (const slug of new Set(landing.plans.flatMap((p) => p.lines.map((l) => l.slug)))) {
  const row = all.rows.get(slug)!
  const { recipe, level } = modelFor(slug, all)
  if (row.category === 'tv' || row.category === 'screen') {
    out[slug] = { size: recipe.size, meshes: [], labels: [] } // render.py hangs these itself, with the film on them
    continue
  }
  if (level !== 'own') console.warn(`${slug}: ${level} drawing`)
  const group = buildModel(recipe, mats, { detail: 2 })
  group.updateMatrixWorld(true)
  const meshes: unknown[] = [], labels: unknown[] = []
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const g = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld)
    const { key, ...label } = (o.material as THREE.Material).userData
    if (label.text) {
      // Corners of the letter-high square, to place and size the words.
      const p = g.getAttribute('position')
      return void labels.push({ ...label, corners: [0, 1, 2].map((i) => [p.getX(i), p.getY(i), p.getZ(i)]) })
    }
    const flat = g.index ? g.toNonIndexed() : g
    meshes.push({ key, p: b64(flat.getAttribute('position').array), n: b64(flat.getAttribute('normal').array), uv: b64(flat.getAttribute('uv').array) })
  })
  out[slug] = { size: recipe.size, wide: recipe.grain ? recipe.grain === 'x' : recipe.size[0] > recipe.size[1] * 1.6, builtIn: hasBuiltInHeight(row as never), role: (row.specs as { role?: string }).role ?? null, meshes, labels }
}
await mkdir(`${ROOT}data/scene-renders`, { recursive: true })
const text = JSON.stringify(out)
await Bun.write(`${ROOT}data/scene-renders/models.json`, text)
console.log(`${Object.keys(out).length} models, ${(text.length / 1e6).toFixed(1)} MB`)
