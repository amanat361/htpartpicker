/** The live 3D room: draws a Scene (./layout) and handles the camera and picking. Plain three.js, inches, rendered only when something changes. */
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'
import type { Slot } from '../catalog/types'
import { buildModel } from './build'
import type { Placed, Scene } from './layout'
import { matKey, Materials } from './materials'

export type View = 'overview' | 'seat' | 'top'
export type Handlers = {
  /** A part was pointed at or tapped; null for bare room. */
  onPick: (part: Placed | null, how: 'hover' | 'tap') => void
}

const SEAT_W = 25
const FOV = { overview: 32, seat: 62, top: 14 }
const smooth = (t: number) => t * t * (3 - 2 * t)

type Pose = { pos: THREE.Vector3; target: THREE.Vector3; fov: number }

export class Room {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(FOV.overview, 1, 4, 9000)
  private controls: OrbitControls
  private mats = new Materials()
  private models = new Map<string, THREE.Group>()
  /** Everything that is redrawn when the room changes. */
  private world = new THREE.Group()
  private own: { dispose(): void }[] = []
  private hits: THREE.Mesh[] = []
  private key = new THREE.DirectionalLight('#fff4e4', 2.1)
  private fill = new THREE.HemisphereLight('#ffffff', '#e9dfd2', 0)
  private glow = new THREE.RectAreaLight('#b7a4e6', 0, 10, 10)
  private beam: THREE.Mesh | null = null
  private outline = new THREE.Group()
  private outlineMat: THREE.MeshBasicMaterial
  private floorTex: THREE.Texture
  private blob: THREE.Texture
  private data: Scene | null = null
  private view: View = 'overview'
  private tween: { from: Pose; to: Pose; t: number; secs: number } | null = null
  private frame = 0
  private last = 0
  private dark = false
  private active: Slot | null = null
  private down: { x: number; y: number } | null = null
  private keys = new Set<string>()
  private still: THREE.Texture | null = null
  private dead = false
  private calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(private canvas: HTMLCanvasElement, private on: Handlers, accent: string) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.shadowMap.autoUpdate = false
    RectAreaLightUniformsLib.init()
    const pm = new THREE.PMREMGenerator(this.renderer)
    const env = new RoomEnvironment()
    this.scene.environment = pm.fromScene(env, 0.04).texture
    env.dispose()
    pm.dispose()
    this.key.castShadow = true
    this.key.shadow.mapSize.set(2048, 2048)
    this.key.shadow.radius = 5
    this.key.shadow.bias = -0.0004
    this.key.shadow.normalBias = 0.6
    this.scene.add(this.key, this.key.target, this.fill, this.glow, this.world, this.outline)
    this.floorTex = planks()
    this.blob = blobTexture()
    // An outline: the part again, a little larger, inside out.
    this.outlineMat = new THREE.MeshBasicMaterial({ color: accent, side: THREE.BackSide, toneMapped: false })
    this.outlineMat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
         vec3 outN = normalize(normalMatrix * normal);
         gl_Position.xy += normalize(outN.xy + 1e-5) * gl_Position.w * 0.008 * vec2(projectionMatrix[0][0] / projectionMatrix[1][1], 1.0);`
      )
    }
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = !this.calm
    this.controls.dampingFactor = 0.12
    this.controls.enablePan = false
    this.controls.addEventListener('change', this.invalidate)
    this.controls.addEventListener('start', () => (this.tween = null))
    canvas.addEventListener('pointerdown', this.pointerDown)
    canvas.addEventListener('pointerup', this.pointerUp)
    canvas.addEventListener('pointermove', this.pointerMove)
    canvas.addEventListener('pointerleave', this.pointerLeave)
    canvas.addEventListener('keydown', this.keyDown)
    canvas.addEventListener('keyup', this.keyUp)
    canvas.addEventListener('blur', this.letGo)
    new THREE.TextureLoader().load('/room/still.webp', (t) => {
      if (this.dead) return t.dispose()
      t.colorSpace = THREE.SRGBColorSpace
      this.still = t
      this.mats.screen.map = t
      this.mats.screen.needsUpdate = true
      this.fitPicture()
      this.invalidate()
    })
  }

  // -------------------------------------------------------------------------
  // What to draw
  // -------------------------------------------------------------------------

  setScene(s: Scene) {
    const first = this.data === null
    const moved = !first && (this.data!.room.w !== s.room.w || this.data!.room.d !== s.room.d || this.data!.room.h !== s.room.h || this.data!.eye.z !== s.eye.z)
    this.data = s
    this.world.clear()
    for (const o of this.own) o.dispose()
    this.own = []
    this.hits = []
    this.beam = null
    this.shell(s)
    this.furniture(s)
    const used = new Set<string>()
    for (const p of s.parts) this.world.add(this.place(p, used))
    // Finishes and parts no longer in the room.
    for (const [k, g] of this.models) if (!used.has(k)) { drop(g); this.models.delete(k) }
    this.fitPicture()
    this.lights()
    this.highlight(this.active)
    if (first || moved) this.go(this.view, first)
    this.renderer.shadowMap.needsUpdate = true
    this.invalidate()
  }

  private place(p: Placed, used: Set<string>): THREE.Object3D {
    const key = `${p.slug ?? JSON.stringify(p.recipe.size)}|${p.slot === 'display' || p.slot === 'screen' ? p.recipe.size.join() : ''}|${p.finish?.name ?? ''}|${JSON.stringify(p.recipe).length}`
    used.add(key)
    let model = this.models.get(key)
    if (!model) {
      model = buildModel(p.recipe, this.mats, { finish: p.finish, detail: 0.8 })
      this.models.set(key, model)
    }
    const [w, h, d] = p.recipe.size
    const g = new THREE.Group()
    g.rotation.set(((p.pitch ?? 0) * Math.PI) / 180, (p.turn * Math.PI) / 180, 0, 'YXZ')
    g.position.set(p.x, p.y, p.z)
    const m = model.clone()
    if (p.pitch !== undefined) m.position.set(0, -h / 2, p.pitch === 90 ? -d / 2 + 0.3 : 0)
    g.add(m)
    const box = new THREE.Mesh(this.keep(new THREE.BoxGeometry(w + 2, h + 1, d + 2)), HIT)
    box.position.copy(m.position).add(new THREE.Vector3(0, h / 2, 0))
    box.userData.part = p
    g.add(box)
    g.userData.slot = p.slot
    this.hits.push(box)
    if (p.pitch === 90) m.traverse((o) => (o.castShadow = false)) // it is inside the ceiling
    if (p.hung) {
      const top = this.data!.room.h, metal = this.mats.get(matKey('satin-black', undefined))
      this.world.add(this.box(1.6, top - p.y - h, 1.6, metal, p.x, p.y + h, p.z), this.box(6, 0.6, 6, metal, p.x, top - 0.6, p.z), this.box(Math.min(9, w * 0.6), 0.4, Math.min(9, d * 0.6), metal, p.x, p.y + h, p.z))
    }
    if (p.y < 14 && p.pitch === undefined && this.data!.risers.some((q) => q.h === p.y) || p.y === 0) this.contact(p.x, p.z, w, d, p.turn, p.y + 0.08)
    return g
  }

  private keep<T extends { dispose(): void }>(o: T): T {
    this.own.push(o)
    return o
  }

  private box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, r = 0) {
    const m = new THREE.Mesh(this.keep(r ? new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d)), mat)
    m.position.set(x, y + h / 2, z)
    m.castShadow = m.receiveShadow = true
    return m
  }

  /** The soft dark patch where something meets the floor. */
  private contact(x: number, z: number, w: number, d: number, turn = 0, y = 0.08, strength = 0.5) {
    const m = new THREE.Mesh(this.keep(new THREE.PlaneGeometry(w * 1.5 + 5, d * 1.5 + 5)), this.keep(new THREE.MeshBasicMaterial({ map: this.blob, transparent: true, opacity: strength, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })))
    m.rotation.set(-Math.PI / 2, 0, (turn * Math.PI) / 180)
    m.position.set(x, y, z)
    this.world.add(m)
  }

  /** Floor, walls and ceiling. Each faces inward only, so the ones between you and the room disappear. */
  private shell({ room: { w, h, d } }: Scene) {
    const wall = this.keep(new THREE.MeshStandardMaterial({ color: '#e6e4e0', roughness: 0.95 }))
    const front = this.keep(new THREE.MeshStandardMaterial({ color: '#959ba9', roughness: 0.95 }))
    const top = this.keep(new THREE.MeshStandardMaterial({ color: '#f1f0ee', roughness: 1 }))
    const trim = this.keep(new THREE.MeshStandardMaterial({ color: '#f4f3f1', roughness: 0.6 }))
    this.floorTex.repeat.set(w / 96, d / 96)
    const floor = this.keep(new THREE.MeshStandardMaterial({ map: this.floorTex, roughness: 0.55, envMapIntensity: 0.7 }))
    const plane = (pw: number, ph: number, m: THREE.Material, x: number, y: number, z: number, rx: number, ry: number) => {
      const o = new THREE.Mesh(this.keep(new THREE.PlaneGeometry(pw, ph)), m)
      o.position.set(x, y, z)
      o.rotation.set(rx, ry, 0)
      o.receiveShadow = true
      this.world.add(o)
      return o
    }
    plane(w, d, floor, 0, 0, d / 2, -Math.PI / 2, 0).userData.floor = true
    plane(w, d, top, 0, h, d / 2, Math.PI / 2, 0)
    const sides: [number, THREE.Material, number, number, number][] = [
      [w, front, 0, 0, 0],
      [w, wall, 0, d, Math.PI],
      [d, wall, -w / 2, d / 2, Math.PI / 2],
      [d, wall, w / 2, d / 2, -Math.PI / 2],
    ]
    for (const [len, m, x, z, ry] of sides) {
      plane(len, h, m, x, h / 2, z, 0, ry)
      const n = [Math.sin(ry) * 0.6, Math.cos(ry) * 0.6]
      plane(len, 4.5, trim, x + n[0]!, 2.25, z + n[1]!, 0, ry)
    }
    // The ceiling's edge, so speakers up there read as being on something.
    const pts = [[-w / 2, 0], [w / 2, 0], [w / 2, d], [-w / 2, d]].map(([x, z]) => new THREE.Vector3(x, h, z))
    this.world.add(new THREE.LineLoop(this.keep(new THREE.BufferGeometry().setFromPoints(pts)), this.keep(new THREE.LineBasicMaterial({ color: '#8d93a3', transparent: true, opacity: 0.35 }))))
  }

  private furniture(s: Scene) {
    const m = (name: string) => this.mats.get(matKey(name, undefined))
    const c = s.console
    if (c) {
      const wood = m('walnut'), dark = m('matte-black'), legs = c.shelf - 1, t = 1
      const g = new THREE.Group()
      const bay = (c.w - 4) / 3
      g.add(this.box(c.w, 1.1, c.d, wood, 0, c.h - 1.1, 0), this.box(c.w, t, c.d, wood, 0, legs, 0), this.box(c.w - 1, c.h - legs - 1.5, 0.5, dark, 0, legs + 0.5, -c.d / 2 + 0.3))
      for (const x of [-c.w / 2 + 0.5, c.w / 2 - 0.5, -bay / 2 - 0.5, bay / 2 + 0.5]) g.add(this.box(t, c.h - legs - t - 1.1, c.d - 0.2, wood, x, legs + t, 0))
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(this.box(1.3, legs, 1.3, dark, x * (c.w / 2 - 4), 0, z * (c.d / 2 - 2.5)))
      g.position.z = c.z
      this.world.add(g)
      this.contact(0, c.z, c.w, c.d, 0, 0.08, 0.7)
    }
    for (const st of s.stands) {
      const metal = m('satin-black')
      const g = new THREE.Group()
      const w = Math.max(7, st.w * 0.95), d = Math.max(8, st.d * 0.9)
      g.add(this.box(w + 2.5, 0.8, d + 2.5, metal, 0, 0.2, 0, 0.3), this.box(2.8, st.h - 1.4, 3.6, metal, 0, 1, 0, 0.6), this.box(w - 1.2, 0.45, d - 1.5, metal, 0, st.h - 0.45, 0))
      g.position.set(st.x, st.y, st.z)
      g.rotation.y = (st.turn * Math.PI) / 180
      this.world.add(g)
      this.contact(st.x, st.z, w + 2, d + 2, st.turn, st.y + 0.08)
    }
    const carpet = this.keep(new THREE.MeshStandardMaterial({ color: '#5a6070', roughness: 1 }))
    for (const r of s.risers) {
      const depth = Math.max(0, s.room.d - r.z)
      if (depth > 6) this.world.add(this.box(s.room.w - 1, r.h, depth, carpet, 0, 0, r.z + depth / 2))
    }
    if (s.seats.length) {
      const first = s.seats.filter((q) => q.floor === 0)
      if (first.length) {
        const xs = first.map((q) => q.x), w = Math.max(...xs) - Math.min(...xs) + SEAT_W + 34
        const near = first[0]!.z
        const rug = this.box(Math.min(w, s.room.w - 24), 0.5, 76, this.keep(new THREE.MeshStandardMaterial({ color: '#c9c5bd', roughness: 1 })), (Math.max(...xs) + Math.min(...xs)) / 2, 0, near - 34, 0.24)
        rug.castShadow = false
        this.world.add(rug)
      }
      const cloth = this.keep(new THREE.MeshStandardMaterial({ color: '#7a8090', roughness: 0.95 }))
      const soft = this.keep(new THREE.MeshStandardMaterial({ color: '#868c9c', roughness: 0.95 }))
      for (const q of s.seats) {
        // q is where the head is; the back cushion starts just behind it.
        const g = new THREE.Group()
        g.add(this.box(SEAT_W, 11, 32, cloth, 0, 2, -7, 1.5), this.box(SEAT_W - 0.6, 6, 25, soft, 0, 12, -10.5, 2.2))
        const back = this.box(SEAT_W - 0.4, 24, 8, soft, 0, 13, 5.5, 3)
        back.rotation.x = 0.17
        g.add(back)
        for (const [side, on] of [[-1, true], [1, q.last]] as const) if (on) g.add(this.box(5, 21, 35, cloth, side * (SEAT_W / 2 + 2.5), 1.5, -7, 1.8))
        g.position.set(q.x, q.floor, q.z)
        this.world.add(g)
        this.contact(q.x, q.z - 5, SEAT_W + 4, 34, 0, q.floor + 0.6, 0.5)
      }
    }
    if (s.beam) {
      const { picture: p, beam: b } = s
      const at = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [(x! * p.w) / 2, p.y + (y! * p.h) / 2, p.z] as const)
      const v: number[] = []
      at.forEach((a, i) => v.push(b.x, b.y, b.z, ...a, ...at[(i + 1) % 4]!))
      const geo = this.keep(new THREE.BufferGeometry())
      geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
      this.beam = new THREE.Mesh(geo, this.keep(new THREE.MeshBasicMaterial({ color: '#b9d0ff', transparent: true, opacity: 0.05, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })))
      this.world.add(this.beam)
    }
  }

  /** Crop the still to the picture's shape rather than squash it. */
  private fitPicture() {
    if (!this.still || !this.data) return
    const img = this.still.image as { width: number; height: number }
    const k = this.data.picture.w / this.data.picture.h / (img.width / img.height)
    this.still.repeat.set(Math.min(1, k), Math.min(1, 1 / k))
    this.still.offset.set((1 - this.still.repeat.x) / 2, (1 - this.still.repeat.y) / 2)
  }

  setLights(on: boolean) {
    this.dark = !on
    this.lights()
    this.invalidate()
  }

  private lights() {
    const s = this.data
    if (!s) return
    const { w, h, d } = s.room
    this.scene.environmentIntensity = this.dark ? 0.09 : 0.5
    this.fill.intensity = this.dark ? 0.05 : 1.15
    this.key.intensity = this.dark ? 0.16 : 1.7
    this.key.color.set(this.dark ? '#9fb4e6' : '#fff4e4')
    this.key.position.set(w * 0.55, h * 2.6, d * 0.95)
    this.key.target.position.set(-w * 0.05, 0, d * 0.42)
    const r = Math.hypot(w, d) / 2 + 20
    Object.assign(this.key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 10, far: h * 3 + d * 2 + w })
    this.key.shadow.camera.updateProjectionMatrix()
    this.glow.intensity = this.dark ? 4.5 : 0
    this.glow.width = s.picture.w
    this.glow.height = s.picture.h
    this.glow.position.set(0, s.picture.y, s.picture.z + 3)
    this.glow.lookAt(0, s.picture.y, s.picture.z + 100)
    this.mats.screen.color.setScalar(this.dark ? 1 : 0.92)
    if (this.beam) (this.beam.material as THREE.MeshBasicMaterial).opacity = this.dark ? 0.07 : 0.03
  }

  /** Outline every part in a slot. */
  highlight(slot: Slot | null) {
    this.active = slot
    this.outline.clear()
    if (slot)
      for (const g of this.world.children) {
        if (g.userData.slot !== slot) continue
        g.updateWorldMatrix(true, true)
        g.traverse((o) => {
          if (!(o instanceof THREE.Mesh) || o.material === HIT || o.userData.label || o.userData.picture) return
          const m = new THREE.Mesh(o.geometry, this.outlineMat)
          m.matrixAutoUpdate = false
          m.matrix.copy(o.matrixWorld)
          this.outline.add(m)
        })
      }
    this.invalidate()
  }

  // -------------------------------------------------------------------------
  // Camera
  // -------------------------------------------------------------------------

  private pose(view: View): Pose {
    const { room: { w, h, d }, eye, picture } = this.data!
    const wide = this.camera.aspect
    if (view === 'seat') {
      const pos = new THREE.Vector3(eye.x, eye.y, eye.z)
      const dir = new THREE.Vector3(0, picture.y, 0).sub(pos).normalize()
      return { pos, target: pos.clone().add(dir), fov: wide < 1.2 ? 74 : FOV.seat }
    }
    if (view === 'top') {
      const t = Math.tan((FOV.top * Math.PI) / 360)
      const far = Math.max((d * 1.08) / 2 / t, (w * 1.08) / 2 / t / wide)
      const target = new THREE.Vector3(0, 0, d / 2)
      return { pos: new THREE.Vector3(0, far + h, d / 2 + 0.5), target, fov: FOV.top }
    }
    // Over the right shoulder of the back row, far enough for the whole room.
    const target = new THREE.Vector3(0, h * 0.3, d * 0.44)
    const dir = new THREE.Vector3(0.62, 0.62, 1).normalize()
    const far = this.fitAll(target, dir, wide)
    return { pos: target.clone().addScaledVector(dir, far), target, fov: FOV.overview }
  }

  /** The distance along dir from which the whole room is in frame. Moves target so the room sits in the middle. */
  private fitAll(target: THREE.Vector3, dir: THREE.Vector3, aspect: number): number {
    const { w, h, d } = this.data!.room
    const right = new THREE.Vector3(0, 1, 0).cross(dir).normalize()
    const up = dir.clone().cross(right)
    const ty = Math.tan((FOV.overview * Math.PI) / 360) * 0.94, tx = ty * aspect
    const corners = [-w / 2, w / 2].flatMap((x) => [0, h].flatMap((y) => [0, d].map((z) => new THREE.Vector3(x, y, z))))
    let far = 0
    for (let i = 0; i < 4; i++) {
      far = 0
      const seen = corners.map((c) => {
        const v = c.clone().sub(target)
        far = Math.max(far, v.dot(dir) + Math.max(Math.abs(v.dot(right)) / tx, Math.abs(v.dot(up)) / ty))
        return v
      })
      const mid = (axis: THREE.Vector3) => {
        const at = seen.map((v) => v.dot(axis) / (far - v.dot(dir)))
        return ((Math.max(...at) + Math.min(...at)) / 2) * far
      }
      const [mx, my] = [mid(right), mid(up)]
      if (i < 3) target.addScaledVector(right, mx).addScaledVector(up, my)
    }
    return far
  }

  go(view: View, now = false) {
    this.view = view
    if (!this.data) return
    this.limits()
    this.fly(this.pose(view), now ? 0 : 0.9)
  }

  private limits() {
    const { w, h, d } = this.data!.room
    const seat = this.view === 'seat'
    const span = Math.hypot(w, d, h)
    this.controls.minDistance = seat ? 0 : span * 0.35
    this.controls.maxDistance = seat ? 5 : span * 9
    this.controls.maxPolarAngle = seat ? Math.PI * 0.95 : Math.PI * 0.49
    this.controls.minPolarAngle = seat ? Math.PI * 0.05 : 0
    this.controls.rotateSpeed = seat ? -0.35 : 0.8
    this.controls.enableZoom = !seat
    this.camera.near = seat ? 3 : span * 0.12 // as far out as it can be: depth is precise enough for thin parts only then
    this.camera.updateProjectionMatrix()
    this.canvas.style.cursor = ''
  }

  private fly(to: Pose, secs: number) {
    const from: Pose = { pos: this.camera.position.clone(), target: this.controls.target.clone(), fov: this.camera.fov }
    if (secs === 0 || this.calm) {
      this.tween = null
      this.apply(to)
    } else this.tween = { from, to, t: 0, secs }
    this.invalidate()
  }

  private apply(p: Pose) {
    this.camera.position.copy(p.pos)
    this.controls.target.copy(p.target)
    this.camera.fov = p.fov
    this.camera.updateProjectionMatrix()
    this.controls.update()
  }

  zoom(k: number) {
    if (this.view === 'seat') {
      const pose = { pos: this.camera.position.clone(), target: this.controls.target.clone(), fov: Math.min(85, Math.max(18, this.camera.fov * k)) }
      return this.fly(pose, 0.25)
    }
    const t = this.controls.target
    const v = this.camera.position.clone().sub(t)
    v.setLength(Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance, v.length() * k)))
    this.fly({ pos: v.add(t), target: t.clone(), fov: this.camera.fov }, 0.25)
  }

  /** Stand somewhere else in the room, still looking the same way. */
  private walk(x: number, z: number, secs: number) {
    const { room, seats, risers, eye } = this.data!
    const look = this.controls.target.clone().sub(this.camera.position)
    const cx = Math.min(room.w / 2 - 10, Math.max(-room.w / 2 + 10, x)), cz = Math.min(room.d - 8, Math.max(this.data!.console ? this.data!.console.d + 26 : 20, z))
    const lift = risers.filter((r) => cz >= r.z).reduce((m, r) => Math.max(m, r.h), 0)
    const seated = seats.some((q) => Math.abs(q.x - cx) < SEAT_W / 2 && Math.abs(q.z - cz) < 16)
    const pos = new THREE.Vector3(cx, Math.min(room.h - 8, (seated ? eye.y : 62) + lift), cz)
    this.fly({ pos, target: pos.clone().add(look), fov: this.camera.fov }, secs)
  }

  resize(w: number, h: number) {
    if (w < 1 || h < 1) return
    const before = this.camera.aspect
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    if (this.data && Math.abs(before - this.camera.aspect) > 0.05) this.go(this.view, true)
    this.draw() // now, or the resized canvas shows blank for a frame
  }

  setAccent(c: string) {
    this.outlineMat.color.set(c)
    this.invalidate()
  }

  // -------------------------------------------------------------------------
  // Pointer and keys
  // -------------------------------------------------------------------------

  private ray(e: PointerEvent): THREE.Raycaster {
    const r = this.canvas.getBoundingClientRect()
    const ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera)
    return ray
  }

  private partAt(e: PointerEvent): Placed | null {
    const hit = this.ray(e).intersectObjects(this.hits, false)[0]
    return (hit?.object.userData.part as Placed | undefined) ?? null
  }

  private pointerDown = (e: PointerEvent) => {
    this.down = e.isPrimary ? { x: e.clientX, y: e.clientY } : null
  }

  private pointerUp = (e: PointerEvent) => {
    const d = this.down
    this.down = null
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return
    const part = this.partAt(e)
    this.on.onPick(part, 'tap')
    if (part || this.view !== 'seat') return
    const at = this.ray(e).ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3())
    const { room } = this.data!
    if (at && Math.abs(at.x) < room.w / 2 && at.z > 0 && at.z < room.d) this.walk(at.x, at.z, 0.8)
  }

  private pointerMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || e.buttons !== 0) return
    const part = this.partAt(e)
    this.canvas.style.cursor = part ? 'pointer' : 'grab'
    this.on.onPick(part, 'hover')
  }

  private pointerLeave = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') this.on.onPick(null, 'hover')
  }

  private keyDown = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]
    if (!k) return
    e.preventDefault()
    this.keys.add(k)
    this.tween = null
    this.invalidate()
  }

  private keyUp = (e: KeyboardEvent) => {
    const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]
    if (k) this.keys.delete(k)
  }

  private letGo = () => this.keys.clear()

  private steer(dt: number) {
    if (!this.keys.size || !this.data) return
    const fwd = Number(this.keys.has('up')) - Number(this.keys.has('down'))
    const side = Number(this.keys.has('right')) - Number(this.keys.has('left'))
    const v = this.controls.target.clone().sub(this.camera.position)
    if (this.view === 'seat') {
      const f = new THREE.Vector3(v.x, 0, v.z).normalize()
      const step = 70 * dt
      this.walk(this.camera.position.x + (f.x * fwd - f.z * side) * step, this.camera.position.z + (f.z * fwd + f.x * side) * step, 0)
    } else {
      const s = new THREE.Spherical().setFromVector3(v.negate())
      s.theta += side * dt * 1.2
      s.phi = Math.min(this.controls.maxPolarAngle, Math.max(0.01, s.phi - fwd * dt))
      this.camera.position.copy(this.controls.target).add(new THREE.Vector3().setFromSpherical(s))
    }
  }

  // -------------------------------------------------------------------------
  // Frames
  // -------------------------------------------------------------------------

  private invalidate = () => {
    if (!this.frame && !this.dead) this.frame = requestAnimationFrame(this.tick)
  }

  private tick = (now: number) => {
    this.frame = 0
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0.016)
    this.last = now
    if (this.tween) {
      const w = this.tween
      w.t = Math.min(1, w.t + dt / w.secs)
      const k = smooth(w.t)
      this.apply({ pos: w.from.pos.clone().lerp(w.to.pos, k), target: w.from.target.clone().lerp(w.to.target, k), fov: w.from.fov + (w.to.fov - w.from.fov) * k })
      if (w.t >= 1) this.tween = null
    }
    this.steer(dt)
    this.controls.update()
    this.draw()
    if (this.tween || this.keys.size) this.invalidate()
  }

  private draw() {
    if (this.data && !this.dead) this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.dead = true
    cancelAnimationFrame(this.frame)
    this.controls.dispose()
    for (const [t, f] of [['pointerdown', this.pointerDown], ['pointerup', this.pointerUp], ['pointermove', this.pointerMove], ['pointerleave', this.pointerLeave]] as const) this.canvas.removeEventListener(t, f)
    this.canvas.removeEventListener('keydown', this.keyDown)
    this.canvas.removeEventListener('keyup', this.keyUp)
    this.canvas.removeEventListener('blur', this.letGo)
    for (const g of this.models.values()) drop(g)
    for (const o of this.own) o.dispose()
    this.mats.dispose()
    this.still?.dispose()
    this.floorTex.dispose()
    this.blob.dispose()
    this.outlineMat.dispose()
    this.scene.environment?.dispose()
    this.renderer.dispose()
  }
}

const KEYS: Record<string, 'up' | 'down' | 'left' | 'right'> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' }
/** Pickable, never drawn. */
const HIT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })

function drop(g: THREE.Object3D) {
  g.traverse((o) => o instanceof THREE.Mesh && (o.geometry as THREE.BufferGeometry).dispose())
}

function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas')
  cv.width = cv.height = size
  draw(cv.getContext('2d')!)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Oak boards running into the room; one tile is 96 in. */
function planks(): THREE.Texture {
  const t = canvasTexture(1024, (g) => {
    let seed = 11
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    const n = 16, w = 1024 / n
    for (let i = 0; i < n; i++) {
      const cut = rnd() * 1024
      for (const y of [cut - 1024, cut]) {
        const l = 60 + rnd() * 9
        g.fillStyle = `hsl(${29 + rnd() * 5} ${26 + rnd() * 8}% ${l}%)`
        g.fillRect(i * w, y, w, 1024)
        for (let k = 0; k < 26; k++) {
          g.fillStyle = `hsl(27 30% ${l - 12}% / ${0.05 + rnd() * 0.12})`
          g.fillRect(i * w + rnd() * w, y + rnd() * 700, 0.8 + rnd() * 1.6, 150 + rnd() * 500)
        }
        g.fillStyle = 'hsl(26 30% 30% / 0.55)'
        g.fillRect(i * w, y, w, 1.6)
      }
      g.fillStyle = 'hsl(26 30% 30% / 0.5)'
      g.fillRect(i * w, 0, 1.4, 1024)
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

function blobTexture(): THREE.Texture {
  return canvasTexture(128, (g) => {
    g.filter = 'blur(12px)'
    g.fillStyle = '#0a0c12'
    g.fillRect(26, 26, 76, 76)
  })
}
