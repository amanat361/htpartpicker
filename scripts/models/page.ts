/** Runs inside the preview browser: draws one recipe to a PNG. Bundled by preview.ts. */
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { buildModel } from '../../lib/room3d/build'
import { Materials } from '../../lib/room3d/materials'
import type { Recipe } from '../../lib/room3d/recipe'

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.shadowMap.enabled = true
const scene = new THREE.Scene()
scene.background = new THREE.Color('#ececf0')
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
scene.environmentIntensity = 0.6
scene.environmentRotation.set(0, 2.4, 0)
const sun = new THREE.DirectionalLight('#fff', 2.2)
sun.position.set(-60, 90, 110)
scene.add(sun)
const mats = new Materials()

function draw(recipe: Recipe, finish: string | undefined, view: 'front' | 'angle' | 'back' | 'flat', w: number, h: number): string {
  renderer.setSize(w, h)
  const g = buildModel(recipe, mats, { finish: recipe.finishes?.find((f) => f.name === finish) ?? recipe.finishes?.[0] })
  scene.add(g)
  const box = new THREE.Box3().setFromObject(g)
  const c = box.getCenter(new THREE.Vector3())
  if (view === 'flat') {
    // Exactly the product's width and height, no perspective, for laying over a photo.
    const [W, H, D] = recipe.size
    const o = new THREE.OrthographicCamera(-W / 2, W / 2, H, 0, 0.1, D * 4 + 100)
    o.position.set(0, 0, D * 2 + 50)
    renderer.render(scene, o)
    const url = renderer.domElement.toDataURL('image/png')
    scene.remove(g)
    return `0|${url}`
  }
  const dir = view === 'front' ? new THREE.Vector3(0, 0, 1) : view === 'back' ? new THREE.Vector3(-0.6, 0.35, -1) : new THREE.Vector3(-0.62, 0.34, 1)
  const cam = new THREE.PerspectiveCamera(view === 'front' ? 8 : 22, w / h, 1, 10000)
  const right = new THREE.Vector3(0, 1, 0).cross(dir).normalize()
  const up = dir.clone().normalize().cross(right)
  // Fit: the box's half extents along the picture axes.
  let ex = 0, ey = 0, ez = 0
  for (let i = 0; i < 8; i++) {
    const v = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(c)
    ex = Math.max(ex, Math.abs(v.dot(right))); ey = Math.max(ey, Math.abs(v.dot(up))); ez = Math.max(ez, Math.abs(v.dot(dir)) / dir.length())
  }
  const t = Math.tan((cam.fov * Math.PI) / 360)
  const dist = Math.max(ey / t, ex / t / cam.aspect) * 1.08 + ez
  cam.position.copy(c).addScaledVector(dir.normalize(), dist)
  cam.lookAt(c)
  renderer.render(scene, cam)
  const url = renderer.domElement.toDataURL('image/png')
  const tris = renderer.info.render.triangles
  scene.remove(g)
  g.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose() })
  return `${tris}|${url}`
}
Object.assign(window, { draw })
