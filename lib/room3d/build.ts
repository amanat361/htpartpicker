/** Recipe -> three.js model. One mesh per surface, so a speaker costs a handful of draw calls. */
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { matKey, type Materials } from './materials'
import type { Body, Finish, Mat, Part, Recipe } from './recipe'

type P2 = [number, number]
const TAU = Math.PI * 2
const rad = (d: number) => (d * Math.PI) / 180
const vec = (pts: P2[]) => pts.map(([x, y]) => new THREE.Vector2(x, y))

// ---------------------------------------------------------------------------
// Outlines
// ---------------------------------------------------------------------------

function roundRect(w: number, h: number, r: number, seg = 6): P2[] {
  const q = Math.max(0, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3))
  const corners: [number, number, number][] = [[w / 2 - q, h / 2 - q, 0], [-w / 2 + q, h / 2 - q, 1], [-w / 2 + q, -h / 2 + q, 2], [w / 2 - q, -h / 2 + q, 3]]
  if (q < 1e-3) return corners.map(([x, y]) => [x, y])
  return corners.flatMap(([x, y, k]) =>
    Array.from({ length: seg + 1 }, (_, i): P2 => {
      const a = (k + i / seg) * (Math.PI / 2)
      return [x + q * Math.cos(a), y + q * Math.sin(a)]
    })
  )
}

/** Superellipse: round 1 is an ellipse, 0 nearly a rectangle. */
function squircle(a: number, b: number, round: number, seg = 48): P2[] {
  const p = 2 + (1 - round) * 10
  return Array.from({ length: seg }, (_, i): P2 => {
    const c = Math.cos((i / seg) * TAU)
    const s = Math.sin((i / seg) * TAU)
    const q = (Math.abs(c) ** p + Math.abs(s) ** p) ** (-1 / p)
    return [a * c * q, b * s * q]
  })
}

function smoothed(pts: P2[], on?: boolean): P2[] {
  if (!on) return pts
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal')
  return c.getPoints(pts.length * 8).slice(0, -1).map((p): P2 => [p.x, p.y])
}

const areaOf = (pts: P2[]) => pts.reduce((s, [x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]!; return s + x * v - u * y }, 0) / 2
const ccw = (pts: P2[]) => (areaOf(pts) < 0 ? [...pts].reverse() : pts)

/** Without points that sit on top of each other: they break the triangulation. */
const distinct = (pts: P2[]) => pts.filter((a, i) => { const b = pts[(i + 1) % pts.length]!; return Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.004 })

/** Move every edge in by r. Edges that would fold over (a corner tighter than r) are dropped and their neighbours meet instead. */
export function inset(pts: P2[], r: number): P2[] {
  const p = distinct(ccw(pts))
  if (r <= 0) return p
  // Each edge as a point on its moved line, and its direction.
  let edges = p.map((a, i) => {
    const b = p[(i + 1) % p.length]!
    const [ux, uy] = norm(b[0] - a[0], b[1] - a[1])
    return { x: a[0] - uy * r, y: a[1] + ux * r, ux, uy, ex: b[0] - uy * r, ey: b[1] + ux * r }
  })
  type Edge = (typeof edges)[number]
  const meet = (e: Edge, f: Edge): P2 => {
    const k = e.ux * f.uy - e.uy * f.ux
    if (Math.abs(k) < 1e-3) return [(e.ex + f.x) / 2, (e.ey + f.y) / 2]
    const t = ((f.x - e.x) * f.uy - (f.y - e.y) * f.ux) / k
    return [e.x + e.ux * t, e.y + e.uy * t]
  }
  for (;;) {
    const n = edges.length
    const at = edges.map((e, i) => meet(edges[(i + n - 1) % n]!, e))
    const kept = edges.filter((e, i) => {
      const [q, w] = [at[i]!, at[(i + 1) % n]!]
      return (w[0] - q[0]) * e.ux + (w[1] - q[1]) * e.uy > 1e-4
    })
    if (kept.length === n || kept.length < 3) return at
    edges = kept
  }
}

const norm = (x: number, y: number): P2 => { const l = Math.hypot(x, y) || 1; return [x / l, y / l] }

// ---------------------------------------------------------------------------
// Solids
// ---------------------------------------------------------------------------

type Hole = { x: number; y: number; pts: P2[]; /** Bounding half sizes. */ hw: number; hh: number; round: boolean; front: number }

const plain = (g: THREE.BufferGeometry) => {
  const out = g.index ? g.toNonIndexed() : g
  for (const k of Object.keys(out.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') out.deleteAttribute(k)
  return out
}

/** An outline pulled d deep along z, centered, edges rounded by r; the front can have holes. */
function slab(pts: P2[], d: number, r: number, holes: P2[][] = [], openBack = false): THREE.BufferGeometry {
  const q = Math.max(0, Math.min(r, d / 2 - 1e-3))
  const outline = ccw(inset(pts, q))
  const g = plain(
    new THREE.ExtrudeGeometry(new THREE.Shape(vec(outline)), {
      depth: d - 2 * q,
      bevelEnabled: q > 0,
      bevelSize: q,
      bevelThickness: q,
      bevelSegments: q > 0.35 ? 5 : q > 0.1 ? 3 : 2,
      curveSegments: 1,
    })
  )
  g.translate(0, 0, -(d - 2 * q) / 2)
  let out: THREE.BufferGeometry = g
  if (holes.length || openBack) {
    const front = new THREE.Shape(vec(outline))
    front.holes.push(...holes.map((h) => new THREE.Path(vec(ccw(h).reverse()))))
    const cap = plain(new THREE.ShapeGeometry(front, 1))
    cap.translate(0, 0, d / 2)
    out = mergeGeometries([without(g, (z, n) => (n > 0.99 && Math.abs(z - d / 2) < 1e-3) || (openBack && n < -0.99 && Math.abs(z + d / 2) < 1e-3)), cap])!
  }
  return soften(out, 0.62)
}

/** Drop flat triangles by the z and z-normal test. */
function without(g: THREE.BufferGeometry, drop: (z: number, nz: number) => boolean): THREE.BufferGeometry {
  const p = g.getAttribute('position')
  const keep: number[] = []
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3()
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2)
    n.subVectors(b, a).cross(c.clone().sub(a)).normalize()
    const flat = Math.abs(a.z - b.z) < 1e-4 && Math.abs(a.z - c.z) < 1e-4
    if (!(flat && drop(a.z, n.z))) keep.push(i, i + 1, i + 2)
  }
  const out = new THREE.BufferGeometry()
  for (const [k, size] of [['position', 3], ['normal', 3], ['uv', 2]] as const) {
    const src = g.getAttribute(k)
    const arr = new Float32Array(keep.length * size)
    keep.forEach((v, j) => { for (let s = 0; s < size; s++) arr[j * size + s] = src.getComponent(v, s) })
    out.setAttribute(k, new THREE.BufferAttribute(arr, size))
  }
  return out
}

/**
 * Smooth shading across edges softer than `crease` (radians), with each face counted by its area: the
 * flat sides of a cabinet stay flat and only the rounded edges between them bend the light.
 */
function soften(g: THREE.BufferGeometry, crease: number): THREE.BufferGeometry {
  const p = g.getAttribute('position')
  const faces = p.count / 3
  const N = new Float32Array(faces * 3) // unit
  const A = new Float32Array(faces)
  const at = new Map<string, number[]>()
  const key = (i: number) => `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`
  const keys: string[] = []
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  for (let f = 0; f < faces; f++) {
    a.fromBufferAttribute(p, f * 3); b.fromBufferAttribute(p, f * 3 + 1).sub(a); c.fromBufferAttribute(p, f * 3 + 2).sub(a)
    b.cross(c)
    const l = b.length()
    A[f] = l
    if (l > 0) b.divideScalar(l)
    N[f * 3] = b.x; N[f * 3 + 1] = b.y; N[f * 3 + 2] = b.z
    for (let v = 0; v < 3; v++) {
      const k = key(f * 3 + v)
      keys.push(k)
      const l2 = at.get(k)
      if (l2) l2.push(f); else at.set(k, [f])
    }
  }
  const cos = Math.cos(crease)
  const out = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const f = Math.floor(i / 3)
    const nx = N[f * 3]!, ny = N[f * 3 + 1]!, nz = N[f * 3 + 2]!
    let x = 0, y = 0, z = 0
    for (const o of at.get(keys[i]!)!) {
      const ox = N[o * 3]!, oy = N[o * 3 + 1]!, oz = N[o * 3 + 2]!
      if (nx * ox + ny * oy + nz * oz < cos) continue
      x += ox * A[o]!; y += oy * A[o]!; z += oz * A[o]!
    }
    const l = Math.hypot(x, y, z)
    out[i * 3] = l ? x / l : nx; out[i * 3 + 1] = l ? y / l : ny; out[i * 3 + 2] = l ? z / l : nz
  }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3))
  return g
}

/** Spin [(radius, out)...] about the face normal (+z). */
function spin(profile: P2[], seg: number): THREE.BufferGeometry {
  const g = plain(new THREE.LatheGeometry(vec(profile), seg))
  g.rotateX(Math.PI / 2)
  return soften(g, 0.7)
}

/** Rings of points at different depths, joined up: horns. */
function loft(rings: { pts: P2[]; z: number }[]): THREE.BufferGeometry {
  const v: number[] = []
  for (let r = 0; r + 1 < rings.length; r++) {
    const a = rings[r]!, b = rings[r + 1]!
    for (let i = 0; i < a.pts.length; i++) {
      const j = (i + 1) % a.pts.length
      const [p, q, s, t] = [a.pts[i]!, a.pts[j]!, b.pts[j]!, b.pts[i]!]
      v.push(...p, a.z, ...q, a.z, ...s, b.z, ...p, a.z, ...s, b.z, ...t, b.z)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((v.length / 3) * 2), 2))
  return soften(g, 0.9)
}

// ---------------------------------------------------------------------------
// The builder
// ---------------------------------------------------------------------------

export type BuildOptions = { finish?: Finish; /** 1 is full detail; lower uses fewer segments. */ detail?: number }

/** The product standing on y = 0, facing +z, in inches. */
export function buildModel(recipe: Recipe, mats: Materials, { finish = recipe.finishes?.[0], detail = 1 }: BuildOptions = {}): THREE.Group {
  const [W, H, D] = recipe.size
  const seg = (d: number) => Math.max(12, Math.min(72, Math.round((22 + d * 5) * detail)))
  const flat = recipe.grain ? recipe.grain === 'x' : W > H * 1.6
  const byMat = new Map<string, THREE.BufferGeometry[]>()
  const out = new THREE.Group()
  const bag = (key: string, g: THREE.BufferGeometry) => { const l = byMat.get(key); if (l) l.push(g); else byMat.set(key, [g]) }
  const add = (g: THREE.BufferGeometry, m: Mat, frame?: THREE.Matrix4) => {
    if (frame) g.applyMatrix4(frame)
    const key = matKey(m, finish)
    if (!(key.endsWith(' spun') && g.getAttribute('uv'))) project(g, flat)
    bag(key, g)
  }

  // --- faces ---------------------------------------------------------------
  const slant = slantOf(recipe)
  const frameOf = (f: NonNullable<Part['f']>, [a, b]: P2, z: number): THREE.Matrix4 => {
    const X = new THREE.Vector3(), N = new THREE.Vector3(), O = new THREE.Vector3()
    switch (f) {
      case 'back': O.set(a, b, -D / 2); X.set(-1, 0, 0); N.set(0, 0, -1); break
      case 'top': O.set(a, H, b); X.set(1, 0, 0); N.set(0, 1, 0); break
      case 'left': O.set(-W / 2, b, a); X.set(0, 0, 1); N.set(-1, 0, 0); break
      case 'right': O.set(W / 2, b, a); X.set(0, 0, -1); N.set(1, 0, 0); break
      case 'slant': {
        const s = slant ?? { z: D / 2, y: H / 2, uz: 0, uy: 1 }
        O.set(a, s.y + s.uy * b, s.z + s.uz * b); X.set(1, 0, 0); N.set(0, -s.uz, s.uy); break
      }
      default: O.set(a, b, D / 2); X.set(1, 0, 0); N.set(0, 0, 1)
    }
    const Y = new THREE.Vector3().crossVectors(N, X)
    return new THREE.Matrix4().makeBasis(X, Y, N).setPosition(O.addScaledVector(N, z))
  }

  // --- holes ---------------------------------------------------------------
  const circle = (r: number): P2[] => Array.from({ length: seg(r * 2) }, (_, i): P2 => [r * Math.cos((i / seg(r * 2)) * TAU), r * Math.sin((i / seg(r * 2)) * TAU)])
  const holeFor = (p: Part): Omit<Hole, 'x' | 'y' | 'front'> | null => {
    switch (p.k) {
      case 'woofer':
      case 'coax': { const r = (p.d / 2) * 0.97; return { pts: circle(r), hw: r, hh: r, round: true } }
      case 'tweeter': { const r = Math.max(p.d * 0.62, ((p.plate ?? p.d * 2.4) / 2) * 0.8); return { pts: circle(r), hw: r, hh: r, round: true } }
      case 'horn': return { pts: squircle((p.w / 2) * 0.985, (p.h / 2) * 0.985, p.round ?? 0.15), hw: p.w / 2, hh: p.h / 2, round: false }
      case 'lens': { const r = (p.d / 2) * 0.9; return { pts: circle(r), hw: r, hh: r, round: true } }
      case 'port': {
        if (p.d) { const r = (p.d / 2) * 0.95; return { pts: circle(r), hw: r, hh: r, round: true } }
        const w = p.w ?? 4, h = p.h ?? 1
        return { pts: roundRect(w, h, Math.min(0.3, h / 2)), hw: w / 2, hh: h / 2, round: false }
      }
      default: return null
    }
  }
  const sunk = new Map<string, boolean>() // `${part index}:${copy}` -> has its hole
  type Face = { x: number; y: number; hw: number; hh: number; front: number; used: Hole[] }
  const faces: Face[] = []
  const bodies = recipe.bodies ?? [{ k: 'box' } as Body]
  const footH = recipe.feet?.h ?? 0
  const bt = recipe.baffle?.t ?? 0
  const geom = (b: Body, i: number) => {
    if (b.k === 'box') {
      const w = b.w ?? W, h = b.h ?? H - footH, d = b.d ?? D - (i === 0 ? bt : 0)
      return { x: b.x ?? 0, y: b.y ?? footH, z: b.z ?? (i === 0 && b.d === undefined ? -bt / 2 : 0), w, h, d }
    }
    if (b.k === 'face') {
      const xs = b.pts.map((p) => p[0]), ys = b.pts.map((p) => p[1])
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
      return { x: (b.x ?? 0) + (x0 + x1) / 2, y: (b.y ?? 0) + y0, z: b.z ?? (i === 0 ? -bt / 2 : 0), w: x1 - x0, h: y1 - y0, d: b.d ?? D - (i === 0 ? bt : 0) }
    }
    if (b.k === 'plan') {
      const xs = b.pts.map((p) => p[0]), zs = b.pts.map((p) => p[1])
      const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs)
      const flat = b.pts.filter((p) => Math.abs(p[1] - z1) < 0.02).map((p) => p[0])
      return { x: (b.x ?? 0) + (x0 + x1) / 2, y: b.y ?? footH, z: (b.z ?? 0) + (z0 + z1) / 2, w: flat.length > 1 && !b.smooth ? Math.max(...flat) - Math.min(...flat) : 0, h: b.h ?? H - footH, d: z1 - z0 }
    }
    return null
  }
  const turned = (b: Body) => 'rx' in b && Boolean(b.rx || b.ry || b.rz)
  bodies.forEach((b, i) => {
    const g = geom(b, i)
    if (g && !turned(b)) faces.push({ x: g.x, y: g.y + g.h / 2, hw: g.w / 2 - 0.12, hh: g.h / 2 - 0.12, front: g.z + g.d / 2, used: [] })
    else faces.push({ x: 0, y: 0, hw: -1, hh: -1, front: -1e9, used: [] })
  })
  const baffle = recipe.baffle && { w: recipe.baffle.w ?? W, h: recipe.baffle.h ?? H - footH, y: recipe.baffle.y ?? footH, x: 0 }
  const baffleFace: Face | null = baffle ? { x: 0, y: baffle.y + baffle.h / 2, hw: baffle.w / 2 - 0.08, hh: baffle.h / 2 - 0.08, front: D / 2, used: [] } : null
  // Top, sides and the leaning face: flat walls of the first body whose surface lies there.
  type Wall = { body: number; f: 'top' | 'left' | 'right' | 'slant'; cx: number; cy: number; hw: number; hh: number; used: Hole[] }
  const walls: Wall[] = []
  bodies.forEach((b, i) => {
    if (turned(b)) return
    const g = geom(b, i)
    if (b.k === 'box' && g) {
      const r = Math.min(b.r ?? 0.12, g.w / 2.1, g.h / 2.1, g.d / 2.1), cr = b.cr ?? r
      if (Math.abs(g.y + g.h - H) < 0.05) walls.push({ body: i, f: 'top', cx: g.x, cy: -g.z, hw: g.w / 2 - cr, hh: g.d / 2 - r, used: [] })
      if (Math.abs(g.x - g.w / 2 + W / 2) < 0.05) walls.push({ body: i, f: 'left', cx: g.z, cy: g.y + g.h / 2, hw: g.d / 2 - r, hh: g.h / 2 - cr, used: [] })
      if (Math.abs(g.x + g.w / 2 - W / 2) < 0.05) walls.push({ body: i, f: 'right', cx: -g.z, cy: g.y + g.h / 2, hw: g.d / 2 - r, hh: g.h / 2 - cr, used: [] })
    }
    if (b.k === 'side' && slant && slant.body === i && !b.smooth) walls.push({ body: i, f: 'slant', cx: b.x ?? 0, cy: slant.len / 2, hw: (b.w ?? W) / 2 - Math.min(b.r ?? 0.1, (b.w ?? W) / 2), hh: slant.len / 2, used: [] })
  })
  recipe.parts?.forEach((p, pi) => {
    const shape = holeFor(p)
    if (!shape) return
    if ((p.f ?? 'front') !== 'front') {
      const fs = p.f === 'sides' ? (['left', 'right'] as const) : p.f === 'back' ? [] : [p.f as Wall['f']]
      for (const f of fs)
        p.at.forEach(([a, b], c) => {
          const wall = walls.find((w) => w.f === f)
          const x = f === 'right' ? -a : a
          const y = f === 'top' ? -b : b
          const free = wall && Math.abs(x - wall.cx) + shape.hw < wall.hw - 0.02 && Math.abs(y - wall.cy) + shape.hh < wall.hh - 0.02 && wall.used.every((o) => Math.hypot(o.x - x, o.y - y) > (o.round && shape.round ? o.hw + shape.hw : Math.hypot(o.hw, o.hh) + Math.min(shape.hw, shape.hh)))
          if (wall && free) { wall.used.push({ ...shape, x, y, front: 0 }); sunk.set(`${pi}:${c}:${f}`, true) }
        })
      return
    }
    p.at.forEach(([x, y], c) => {
      const hole: Hole = { ...shape, x, y, front: D / 2 + (p.z ?? 0) }
      const fits = (f: Face) => {
        if (Math.abs(f.front - hole.front) > bt + 0.6) return false
        if (Math.abs(x - f.x) + hole.hw > f.hw || Math.abs(y - f.y) + hole.hh > f.hh) return false
        return f.used.every((o) => {
          const dx = Math.abs(o.x - x), dy = Math.abs(o.y - y)
          return o.round && hole.round ? Math.hypot(dx, dy) > o.hw + hole.hw + 0.02 : dx > o.hw + hole.hw + 0.02 || dy > o.hh + hole.hh + 0.02
        })
      }
      const hit = [...(baffleFace ? [baffleFace] : []), ...faces].filter(fits)
      // A hole through the front board but not the box behind it would show the box, so it needs both.
      const ok = baffleFace && Math.abs(baffleFace.front - hole.front) < 0.1 ? hit.includes(baffleFace) && hit.includes(faces[0]!) : hit.length > 0
      sunk.set(`${pi}:${c}`, ok)
      if (ok) for (const f of hit) f.used.push(hole)
    })
  })
  /** Swap a flat wall of a finished body (in product space) for one with its holes. */
  const cutWalls = (g: THREE.BufferGeometry, i: number): THREE.BufferGeometry => {
    let out = g
    for (const w of walls) {
      if (w.body !== i || !w.used.length) continue
      const F = frameOf(w.f, [0, 0], 0)
      out.applyMatrix4(F.clone().invert())
      const shape = new THREE.Shape(vec(ccw([[-w.hw, -w.hh], [w.hw, -w.hh], [w.hw, w.hh], [-w.hw, w.hh]].map(([x, y]): P2 => [x! + w.cx, y! + w.cy]))))
      shape.holes.push(...w.used.map((h) => new THREE.Path(vec(ccw(h.pts.map(([x, y]): P2 => [x + h.x, y + h.y])).slice().reverse()))))
      out = mergeGeometries([without(plain(out), (z, n) => n > 0.99 && Math.abs(z) < 0.01), plain(new THREE.ShapeGeometry(shape, 1))])!
      out.applyMatrix4(F)
    }
    return out
  }
  const cutsIn = (f: Face) => f.used.map((h) => h.pts.map(([px, py]): P2 => [px + h.x - f.x, py + h.y - f.y]))

  // --- bodies --------------------------------------------------------------
  bodies.forEach((b, i) => {
    if (b.k === 'rod') {
      const a = new THREE.Vector3(...b.from), c = new THREE.Vector3(...b.to)
      const g = plain(new THREE.CylinderGeometry(b.d / 2, b.d / 2, a.distanceTo(c), seg(b.d)))
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.clone().sub(a).normalize())
      return add(g, b.m ?? '$trim', new THREE.Matrix4().compose(a.add(c).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)))
    }
    const m = b.m ?? '$cab'
    const spun = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-rad(b.rx ?? 0), rad(b.ry ?? 0), rad(b.rz ?? 0)))
    if (b.k === 'turn') {
      const g = plain(new THREE.LatheGeometry(vec(b.pts), seg(Math.max(...b.pts.map((p) => p[0])) * 2)))
      return add(soften(g, 0.6), m, spun.setPosition(b.x ?? 0, b.y ?? 0, b.z ?? 0))
    }
    if (b.k === 'side') {
      // Seen from the right: z runs left, so mirror it into the outline and turn the slab to face +x.
      const g = slab(smoothed(b.pts, b.smooth).map(([z, y]): P2 => [-z, y]), b.w ?? W, b.r ?? 0.1)
      g.rotateY(Math.PI / 2)
      g.applyMatrix4(spun.setPosition(b.x ?? 0, b.y ?? 0, b.z ?? 0))
      return add(cutWalls(g, i), m)
    }
    const s = geom(b, i)!
    const f = faces[i]!
    if (b.k === 'plan') {
      const g = slab(smoothed(b.pts, b.smooth).map(([x, z]): P2 => [x, -z]), s.h, b.r ?? 0.1)
      g.rotateX(-Math.PI / 2)
      const place = spun.setPosition(b.x ?? 0, (b.y ?? footH) + s.h / 2, b.z ?? 0)
      if (!f.used.length) return add(g, m, place)
      const zf = s.d / 2 + (s.z - (b.z ?? 0))
      const cap = new THREE.Shape(vec(ccw(roundRect(s.w, s.h - 2 * (b.r ?? 0.1), 0))))
      cap.holes.push(...cutsIn(f).map((h) => new THREE.Path(vec(ccw(h).reverse()))))
      const flat = plain(new THREE.ShapeGeometry(cap, 1))
      flat.translate(s.x - (b.x ?? 0), 0, zf)
      return add(mergeGeometries([without(plain(g), (z, n) => n > 0.99 && Math.abs(z - zf) < 0.03), flat])!, m, place)
    }
    if (b.k === 'face') {
      const mid = b.pts.map(([x, y]): P2 => [x - (s.x - (b.x ?? 0)), y - (s.y - (b.y ?? 0)) - s.h / 2])
      return add(slab(smoothed(mid, b.smooth), s.d, b.r ?? 0.1, cutsIn(f)), m, spun.setPosition(s.x, s.y + s.h / 2, s.z))
    }
    const r = Math.min(b.r ?? 0.12, s.w / 2.1, s.h / 2.1, s.d / 2.1)
    const g = slab(roundRect(s.w, s.h, b.cr ?? r, (b.cr ?? r) > 1 ? 10 : 5), s.d, r, cutsIn(f))
    g.applyMatrix4(spun.setPosition(s.x, s.y + s.h / 2, s.z))
    add(cutWalls(g, i), m)
  })
  if (recipe.baffle && baffle && baffleFace) {
    const r = recipe.baffle.r ?? 0.12
    const g = slab(roundRect(baffle.w, baffle.h, recipe.baffle.cr ?? r, 8), bt, r, cutsIn(baffleFace), true)
    add(g, recipe.baffle.m ?? '$baffle', new THREE.Matrix4().makeTranslation(0, baffle.y + baffle.h / 2, D / 2 - bt / 2))
  }

  // --- feet ----------------------------------------------------------------
  if (recipe.feet && footH > 0) {
    const { k = 'pads', m = 'black-plastic', inset: far = 1.2, d = 1.3 } = recipe.feet
    if (k === 'plinth') add(slab(roundRect(W, D, 0.3), footH, 0.08), m, new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, footH / 2, 0))
    else
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          const x = sx * (W / 2 - far), z = sz * (D / 2 - far)
          if (k === 'outriggers') {
            add(slab(roundRect(d * 2.4, d, d / 2.2), footH * 0.45, 0.08), m, new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(sx * (W / 2 + d * 0.2), footH * 0.75, z))
            add(plain(new THREE.CylinderGeometry(d * 0.28, d * 0.34, footH * 0.6, 16)), m, new THREE.Matrix4().makeTranslation(sx * (W / 2 + d * 0.85), footH * 0.3, z))
          } else {
            const top = k === 'spikes' ? d * 0.3 : d / 2
            add(plain(new THREE.CylinderGeometry(top, k === 'spikes' ? 0.04 : d / 2.2, footH, 20)), m, new THREE.Matrix4().makeTranslation(x, footH / 2, z))
          }
        }
  }

  // --- parts ---------------------------------------------------------------
  recipe.parts?.forEach((p, pi) => {
    const fs = p.f === 'sides' ? (['left', 'right'] as const) : [p.f ?? 'front']
    for (const f of fs)
      p.at.forEach((at, c) => {
        const deep = sunk.get(f === 'front' ? `${pi}:${c}` : `${pi}:${c}:${f}`) === true
        part(p, frameOf(f, at, p.z ?? 0), deep)
      })
  })

  function part(p: Part, M: THREE.Matrix4, deep: boolean) {
    const put = (g: THREE.BufferGeometry, m: Mat) => add(g, m, M)
    /** With no hole to sit in, a driver is flattened and stands just proud of the face. */
    const Z = (z: number) => (deep ? z : 0.1 + Math.max(z, -4) * 0.02 + Math.max(z, 0) * 0.98)
    const S = (pts: P2[]): P2[] => pts.map(([r, z]) => [r, Z(z)])
    /** Bolts, cone ribs and surround notches. a and b are the surround's edges, c where the cone ends. */
    const extras = (q: { screws?: number; ribs?: number; pleats?: number; cone?: Mat; roll?: Mat }, R: number, a: number, b: number, c: number, depth: number) => {
      const ring = (count: number, make: () => THREE.BufferGeometry, m: Mat) => {
        for (let i = 0; i < count; i++) put(make().rotateZ(((i + 0.5) / count) * TAU), m)
      }
      if (q.screws) ring(q.screws, () => plain(new THREE.CylinderGeometry(R * 0.028, R * 0.028, 0.05, 10)).rotateX(Math.PI / 2).translate((R + a) / 2, 0, 0.13), 'black-metal')
      if (q.pleats) ring(q.pleats, () => plain(new THREE.BoxGeometry(a - b, (TAU * b) / q.pleats! / 2.6, R * 0.05)).translate((a + b) / 2, 0, Z(R * 0.005)), q.roll ?? 'rubber')
      if (q.ribs) {
        const len = Math.hypot(b - c, depth) * 0.72
        ring(q.ribs, () => plain(new THREE.BoxGeometry(len, 0.05, 0.05)).rotateY(Math.atan2(deep ? depth : 0.05, b - c) * -1).translate((b + c) / 2, 0, Z(-0.06 - depth * 0.55) + 0.02), q.cone ?? '$cone')
      }
    }
    switch (p.k) {
      case 'woofer': {
        const R = p.d / 2, n = seg(p.d), rim = p.rim ?? 0.13, a = R * (1 - rim), b = a - R * (p.rollW ?? 0.13)
        const capR = p.cap === 'none' ? 0.02 : (p.capD ?? p.d * 0.34) / 2
        const depth = R * (p.deep ?? 0.4)
        extras(p, R, a, b, p.cap === 'none' ? 0 : capR, depth)
        if (rim > 0) put(spin([[R, -0.03], [R, 0.07], [R - 0.05, 0.12], [a + R * 0.03, 0.12], [a, 0.02], [a, -0.12]].map(([r, z]): P2 => [r!, z!]), n), p.ring ?? '$ring')
        put(spin(S(arc(a, b, -0.05, R * 0.055, 7)), n), p.roll ?? 'rubber')
        const mid = (b + capR) / 2
        put(spin(S([[b, -0.06], [b * 0.55 + mid * 0.45, -0.06 - depth * 0.3], [mid, -0.06 - depth * 0.58], [capR, -0.06 - depth]]), n), p.cone ?? '$cone')
        const cm = p.capM ?? p.cone ?? '$cone'
        if (p.cap === 'bullet') put(spin([[capR * 0.75, Z(-0.06 - depth)], [capR * 0.7, Z(-depth * 0.5)], [capR * 0.45, Z(-depth * 0.15)], [0, Z(0)]], 24), cm)
        else if (p.cap === 'dish') put(spin(S([[capR, -0.06 - depth], [capR * 0.6, -0.06 - depth - capR * 0.2], [0, -0.06 - depth - capR * 0.28]]), n), cm)
        else if (p.cap !== 'none') put(spin(S([[capR, -0.05 - depth], [capR * 0.86, -depth + capR * 0.16], [capR * 0.55, -depth + capR * 0.32], [0, -depth + capR * 0.42]]), n), cm)
        return
      }
      case 'coax': {
        const R = p.d / 2, n = seg(p.d), rim = p.rim ?? 0.1, a = R * (1 - rim), b = a - R * (p.rollW ?? 0.1), t = R * (p.tw ?? 0.3)
        extras(p, R, a, b, t * 1.12, R * 0.23)
        if (rim > 0) put(spin([[R, -0.03], [R, 0.08], [a, 0.1], [a, -0.1]], n), p.ring ?? '$ring')
        put(spin(S(arc(a, b, -0.05, R * 0.03, 5)), n), p.roll ?? 'rubber')
        put(spin(S([[b, -0.06], [R * 0.6, -R * 0.13], [t * 1.12, -R * 0.29]]), n), p.cone ?? '$cone')
        const tw = p.tweeter ?? p.cone ?? '$cone'
        put(spin(S([[t * 1.12, -R * 0.29], [t, -R * 0.27], [t * 0.6, -R * 0.36], [t * 0.5, -R * 0.37]]), n), tw)
        put(spin(S([[t * 0.5, -R * 0.37], [t * 0.35, -R * 0.33], [0, -R * 0.3]]), 24), tw)
        for (let i = 0; i < 9; i++) {
          const g = plain(new THREE.BoxGeometry(t * 0.62, 0.05, R * 0.05))
          g.translate(t * 0.62, 0, Z(-R * 0.29))
          g.rotateZ((i / 9) * TAU)
          put(g, tw)
        }
        return
      }
      case 'tweeter': {
        const R = (p.plate ?? p.d * 2.4) / 2, r = p.d / 2, n = seg(p.d * 2), h = Math.max(r * 1.24, R * 0.8)
        put(spin([[R, -0.03], [R, 0.05], [R - 0.05, 0.08], [h, 0.06], ...S([[r * 1.25, -r * 0.5], [r * 1.05, -r * 0.55]])], n), p.plateM ?? '$ring')
        if (p.mesh) put(spin(S([[h, 0.02], [h * 0.6, r * 0.18], [0, r * 0.26]]), n), p.mesh)
        else put(spin(S([[r * 1.06, -r * 0.55], [r * 0.95, -r * 0.42], [r * 0.6, -r * 0.05], [0, r * 0.12]]), n), p.m ?? '$trim')
        return
      }
      case 'horn': {
        const dp = p.deep ?? Math.min(p.w, p.h) * 0.42, round = p.round ?? 0.15
        const rings = Array.from({ length: 11 }, (_, i) => {
          const t = 1 - i / 10
          const f = t ** 2.1
          return { pts: squircle(0.5 + (p.w / 2 - 0.5) * f, 0.5 + (p.h / 2 - 0.5) * f, round + (1 - round) * (1 - t)), z: Z(0.05 - dp * (1 - t)) }
        })
        put(loft([{ pts: squircle(p.w / 2 + 0.06, p.h / 2 + 0.06, round), z: 0 }, { pts: squircle(p.w / 2 + 0.03, p.h / 2 + 0.03, round), z: 0.08 }, ...rings]), p.m ?? '$ring')
        put(spin(S([[0.52, 0.05 - dp], [0.36, 0.13 - dp], [0, 0.2 - dp]]), 20), p.tip ?? '$trim')
        return
      }
      case 'ribbon': {
        const frame = slab(roundRect(p.w + 0.5, p.h + 0.5, 0.12), 0.12, 0.04)
        frame.translate(0, 0, 0.04)
        put(frame, p.frame ?? '$ring')
        const n = Math.max(4, Math.round(p.w / 0.16))
        for (let i = 0; i < n; i++) {
          const g = plain(new THREE.BoxGeometry((p.w / n) * 0.55, p.h, 0.08))
          g.translate(-p.w / 2 + ((i + 0.5) * p.w) / n, 0, 0.1)
          put(g, p.m ?? 'gold')
        }
        return
      }
      case 'port': {
        if (p.d) {
          const R = p.d / 2
          put(spin([[R * 1.1, 0], [R * 1.08, 0.06], [R * 0.96, 0.05], ...S([[R * 0.84, -R * 0.35], [R * 0.78, -R], [R * 0.78, -R * 2.4]])], seg(p.d)), p.ring ?? 'black-plastic')
          put(spin(S([[R * 0.8, -R * 2.3], [0, -R * 2.3]]), seg(p.d)), '#030303 matte')
        } else {
          const w = p.w ?? 4, h = p.h ?? 1, r = Math.min(0.3, h / 2)
          put(loft([{ pts: roundRect(w + 0.06, h + 0.06, r), z: 0.03 }, { pts: roundRect(w - 0.1, h - 0.1, r), z: Z(-0.1) }, { pts: roundRect(w - 0.12, h - 0.12, r), z: Z(-3) }]), p.ring ?? 'black-plastic')
          const back = plain(new THREE.PlaneGeometry(w, h))
          back.translate(0, 0, Z(-2.9))
          put(back, '#030303 matte')
        }
        return
      }
      case 'panel':
      case 'grille': {
        if (Math.min(p.w, p.h) < 0.03) return // `like` can shrink a hairline to nothing
        const t = p.t ?? (p.k === 'grille' ? 0.45 : 0.05)
        const g = slab(roundRect(p.w, p.h, p.r ?? (p.k === 'grille' ? 0.3 : 0.03), 8), t + 0.04, p.k === 'grille' ? Math.min(0.25, t * 0.6) : Math.min(0.04, t * 0.4))
        g.translate(0, 0, t / 2 - 0.02)
        put(g, p.m ?? (p.k === 'grille' ? '$grille' : '$trim'))
        return
      }
      case 'knob': {
        const R = p.d / 2, t = p.t ?? 0.8, n = seg(p.d * 2), e = Math.min(0.06, t / 3)
        put(spin([[R, 0], [R * 0.985, t - e], [R * 0.985 - e, t], [0, t]], n), p.m ?? '$ring')
        if (p.ring) put(spin([[R * 1.12, 0], [R * 1.1, 0.1], [R * 0.99, 0.1]], n), p.ring)
        return
      }
      case 'lens': {
        const R = p.d / 2, n = seg(p.d * 1.5)
        put(spin([[R, 0], [R, 0.18], [R * 0.92, 0.22], ...S([[R * 0.82, -0.2], [R * 0.74, -0.7]])], n), p.ring ?? 'black-metal')
        put(spin(S([[R * 0.78, -0.65], [R * 0.5, -0.42], [0, -0.32]]), n), '#0c1426 gloss')
        return
      }
      case 'label': {
        const [c] = matKey(p.m ?? '$trim', finish).split(' ')
        const { material, aspect } = mats.label(p.text, c!, p.weight ?? 600, p.space ?? 0.02, p.font === 'serif')
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.h * aspect, p.h).translate(0, 0, 0.012).applyMatrix4(M), material)
        mesh.userData.label = true
        out.add(mesh)
        return
      }
      case 'picture': {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h).translate(0, 0, 0.02).applyMatrix4(M), mats.screen)
        mesh.userData.picture = true
        out.add(mesh)
      }
    }
  }

  for (const [key, list] of byMat) {
    const mesh = new THREE.Mesh(list.length === 1 ? list[0]! : mergeGeometries(list)!, mats.get(key))
    mesh.castShadow = mesh.receiveShadow = true
    out.add(mesh)
  }
  return out
}

/** Points on a half circle from radius a to b, bulging out by h. */
function arc(a: number, b: number, z: number, h: number, n: number): P2[] {
  return Array.from({ length: n + 1 }, (_, i): P2 => [a + ((b - a) * i) / n, z + h * Math.sin((Math.PI * i) / n)])
}

type Slant = { z: number; y: number; uz: number; uy: number; len: number; body: number }
/** The leaning face of a wedge: its lower end and the direction up it. */
function slantOf(r: Recipe) {
  let best: Slant | null = null
  for (const [body, b] of (r.bodies ?? []).entries()) {
    if (b.k !== 'side') continue
    const pts = ccw(b.pts)
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length]!
      const len = Math.hypot(q[0] - p[0], q[1] - p[1])
      const nz = (q[1] - p[1]) / len, ny = -(q[0] - p[0]) / len // outward for a counter-clockwise outline
      if (nz > 0.1 && ny > 0.1 && len > (best?.len ?? 0)) best = { z: p[0] + (b.z ?? 0), y: p[1] + (b.y ?? 0), uz: (q[0] - p[0]) / len, uy: (q[1] - p[1]) / len, len, body }
    })
  }
  return best as Slant | null
}

/** Texture coordinates from the side each triangle faces; grain runs up the cabinet, or along it when sideways. 24 in per tile. */
function project(g: THREE.BufferGeometry, sideways: boolean) {
  const p = g.getAttribute('position'), n = g.getAttribute('normal')
  const uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i += 3) {
    const x = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)), y = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)), z = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2))
    // A broad upright face turned away from the axes gets its grain along its own width; narrow ones are bits of a curve and must stay joined up.
    const xs = [0, 1, 2].map((j) => p.getX(i + j)), zs = [0, 1, 2].map((j) => p.getZ(i + j))
    const wide = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) > 1.5 && y < 0.3
    const l = Math.hypot(x, z) || 1
    const [tx, tz] = [(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2)) / l, -(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)) / l]
    for (let k = i; k < i + 3; k++) {
      const [u, v] = wide ? [p.getX(k) * tx + p.getZ(k) * tz, p.getY(k)] : z >= x && z >= y ? [p.getX(k), p.getY(k)] : x >= y ? [p.getZ(k) + 7, p.getY(k)] : [p.getX(k), p.getZ(k)]
      uv[k * 2] = (sideways ? v : u) / 24
      uv[k * 2 + 1] = (sideways ? u : v) / 24
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
}
