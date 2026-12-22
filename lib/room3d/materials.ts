/** Surfaces for recipe materials (see Mat in ./recipe). */
import * as THREE from 'three'
import type { Finish, Mat } from './recipe'

type Grain = 'wood' | 'oak' | 'spun' | 'cloth' | 'perf' | 'soft'
type Look = { c: string; r: number; me?: number; coat?: number; grain?: Grain; glow?: number }

const SURFACE: Record<string, Omit<Look, 'c'>> = {
  satin: { r: 0.5 },
  matte: { r: 0.85 },
  gloss: { r: 0.18, coat: 1 },
  metal: { r: 0.34, me: 0.85 },
  polished: { r: 0.14, me: 1 },
  wood: { r: 0.55, grain: 'wood' },
  /** Open grain under dark stain: pale pores on a dark ground. */
  oak: { r: 0.5, grain: 'oak' },
  /** Metal brushed in circles: the shine fans out from the middle. Only on round parts. */
  spun: { r: 0.42, me: 0.55, grain: 'spun' },
  cloth: { r: 0.97, grain: 'cloth' },
  perf: { r: 0.6, me: 0.35, grain: 'perf' },
  soft: { r: 0.95, grain: 'soft' },
  glow: { r: 0.6, glow: 1.4 },
}

/** Named surfaces, so the same black ash looks the same on every speaker. */
export const PALETTE: Record<string, string> = {
  'black-ash': '#1d1d1f wood',
  'black-oak': '#3f4043 oak',
  'satin-black': '#1b1b1d satin',
  'matte-black': '#161618 matte',
  'gloss-black': '#0b0b0d gloss',
  'black-plastic': '#19191b satin',
  'dark-grey': '#3a3b3f satin',
  grey: '#77797e satin',
  'light-grey': '#b9bbbf satin',
  'satin-white': '#eeeeec satin',
  'gloss-white': '#f4f4f3 gloss',
  walnut: '#80563d wood',
  'dark-walnut': '#4a3023 wood',
  cherry: '#7a3b26 wood',
  rosewood: '#4b241d wood',
  oak: '#b48a5c wood',
  'light-oak': '#cdab7f wood',
  mahogany: '#5a2c20 wood',
  espresso: '#33231c wood',
  copper: '#c8743c metal',
  'copper-dark': '#94532d metal',
  gold: '#c3a062 metal',
  brass: '#b08d52 metal',
  aluminium: '#c3c6ca metal',
  'spun-aluminium': '#a9adb2 spun',
  'dark-aluminium': '#6c7076 metal',
  chrome: '#d9dbde polished',
  'black-metal': '#232427 metal',
  rubber: '#111112 matte',
  'black-cone': '#202124 satin',
  'grey-cone': '#8b8e93 satin',
  'silver-cone': '#b4b7bb metal',
  'white-cone': '#e2e2df satin',
  kevlar: '#c9a94a soft',
  'glass-fibre': '#3a3c40 soft',
  'black-cloth': '#151517 cloth',
  'grey-cloth': '#56585d cloth',
  'light-cloth': '#b7b8ba cloth',
  'white-cloth': '#e4e4e1 cloth',
  'black-perf': '#1b1c1e perf',
  'silver-perf': '#8f9296 perf',
  'white-perf': '#e6e6e4 perf',
  glass: '#07080b gloss',
  'display-blue': '#7fc4ff glow',
  'display-white': '#e8eefc glow',
  'display-green': '#7fe0b2 glow',
  'display-amber': '#ffb45a glow',
}

const DEFAULTS: Required<Omit<Finish, 'name'>> = {
  cab: 'black-ash',
  baffle: '$cab',
  cone: 'black-cone',
  ring: 'black-plastic',
  trim: 'aluminium',
  grille: 'black-cloth',
}

/** '$cone' and names down to a '#hex surface' key; the same key always means the same material. */
export function matKey(m: Mat, finish: Finish | undefined): string {
  let k = m
  for (let i = 0; i < 4 && k.startsWith('$'); i++) {
    const slot = k.slice(1) as keyof typeof DEFAULTS
    k = finish?.[slot] ?? DEFAULTS[slot] ?? 'black-plastic'
  }
  k = PALETTE[k] ?? k
  return /^#[0-9a-f]{6}( \w+)?$/i.test(k) ? (k.includes(' ') ? k : `${k} satin`) : '#ff00ff matte' // loud on purpose: a typo in a recipe
}

export class Materials {
  private cache = new Map<string, THREE.Material>()
  private textures = new Map<string, THREE.Texture>()
  /** The picture on TVs and screens; the room swaps its map. */
  readonly screen = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })

  get(key: string): THREE.Material {
    const had = this.cache.get(key)
    if (had) return had
    const [c, s = 'satin'] = key.split(' ')
    const look: Look = { c: c!, ...(SURFACE[s] ?? SURFACE.satin!) }
    const base = { side: THREE.DoubleSide, color: new THREE.Color(look.c), roughness: look.r, metalness: look.me ?? 0 }
    const m = look.coat ? new THREE.MeshPhysicalMaterial({ ...base, clearcoat: 1, clearcoatRoughness: 0.06 }) : new THREE.MeshStandardMaterial(base)
    if (look.glow) {
      m.emissive = new THREE.Color(look.c)
      m.emissiveIntensity = look.glow
    }
    if (look.grain) {
      const t = this.texture(look.grain)
      if (look.grain === 'wood') m.map = t
      else if (look.grain === 'perf' || look.grain === 'oak' || look.grain === 'spun') m.map = t
      m.bumpMap = t
      m.bumpScale = look.grain === 'cloth' || look.grain === 'perf' || look.grain === 'soft' ? 1.2 : 0.4
    }
    this.cache.set(key, m)
    return m
  }

  /** A flat sign with transparent ground. */
  label(text: string, color: string, weight: number, space: number, serif: boolean): { material: THREE.Material; aspect: number } {
    const key = `label:${text}:${color}:${weight}:${space}:${serif}`
    let m = this.cache.get(key) as THREE.MeshStandardMaterial | undefined
    if (!m) {
      const H = 64
      const cv = document.createElement('canvas')
      const g = cv.getContext('2d')!
      const font = `${weight} ${H * 0.98}px ${serif ? 'Georgia, "Times New Roman", serif' : '"Helvetica Neue", Arial, sans-serif'}`
      g.font = font
      g.letterSpacing = `${space * H}px`
      const w = Math.ceil(g.measureText(text).width) + 8
      cv.width = Math.min(w, 2048)
      cv.height = H
      g.font = font
      g.letterSpacing = `${space * H}px`
      g.textBaseline = 'alphabetic'
      g.fillStyle = color
      g.fillText(text, 4, H * 0.86)
      const t = new THREE.CanvasTexture(cv)
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 8
      m = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.45, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false })
      m.userData.aspect = cv.width / cv.height
      this.cache.set(key, m)
      this.textures.set(key, t)
    }
    return { material: m, aspect: m.userData.aspect as number }
  }

  /** Grey-scale tiles, 512 px = 24 in, multiplied by the material's color. */
  private texture(kind: Grain): THREE.Texture {
    const had = this.textures.get(kind)
    if (had) return had
    const S = 512
    const cv = document.createElement('canvas')
    cv.width = cv.height = S
    const g = cv.getContext('2d')!
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    const id = g.createImageData(S, S)
    const put = (i: number, v: number) => {
      id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = Math.max(0, Math.min(255, v))
      id.data[i * 4 + 3] = 255
    }
    if (kind === 'wood') {
      // Streaks along v: sums of sines across u that drift slowly with v, plus pores.
      const waves = Array.from({ length: 44 }, () => ({ f: Math.ceil(rnd() ** 0.9 * 170) + 2, p: rnd() * 6.28, a: 0.3 + rnd(), d: Math.ceil(rnd() * 2), k: rnd() * 1.6 }))
      const total = waves.reduce((s, w) => s + w.a, 0)
      const pores = Array.from({ length: S }, () => (rnd() > 0.8 ? rnd() * 0.22 : 0))
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const u = (x / S) * Math.PI * 2
          const v = (y / S) * Math.PI * 2
          let s = 0
          for (const w of waves) s += w.a * Math.sin(w.f * u + w.p + w.k * Math.sin(w.d * v + w.p))
          const pore = pores[x]! * (0.5 + 0.5 * Math.sin(3 * v + x))
          put(y * S + x, 218 + (s / total) * 85 - pore * 160 + rnd() * 8)
        }
    } else if (kind === 'oak') {
      // Fine lines along v that lean around wide, slow cathedral shapes and break off into pores.
      const bend = Array.from({ length: 5 }, (_, i) => ({ f: i + 1, p: rnd() * 6.28, d: 1 + (i % 2), a: 1.6 / (i + 1) }))
      const lines = Array.from({ length: 30 }, () => ({ f: Math.ceil(rnd() * 90) + 50, p: rnd() * 6.28, a: 0.5 + rnd() }))
      const total = lines.reduce((s, w) => s + w.a, 0)
      const dash = Array.from({ length: S }, () => rnd() * 6.28)
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const u = (x / S) * Math.PI * 2, v = (y / S) * Math.PI * 2
          let w = 0
          for (const b of bend) w += b.a * 0.035 * Math.sin(b.f * u + b.p + Math.sin(b.d * v + b.p * 2))
          let s = 0
          for (const l of lines) s += l.a * Math.sin(l.f * (u + w) + l.p)
          const line = Math.max(0, (s / total) * 3.2)
          const broken = 0.6 + 0.4 * Math.sin(9 * v + dash[x]!)
          put(y * S + x, 128 + line * broken * 95 + rnd() * 16)
        }
    } else if (kind === 'spun') {
      // u goes round the part, so bands across u become a fan of light.
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const a = (x / S) * Math.PI * 2
          const fan = Math.max(0, Math.cos(2 * a - 0.9)) ** 6 * 95 + Math.max(0, Math.cos(2 * a + 0.8)) ** 18 * 45
          put(y * S + x, 140 + fan + (((y * 7919) % 13) - 6) * 1.6 + rnd() * 6)
        }
    } else if (kind === 'perf') {
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const row = Math.floor(y / 4)
          const dx = ((x + (row % 2) * 2) % 4) - 1.5
          const dy = (y % 4) - 1.5
          put(y * S + x, dx * dx + dy * dy < 2 ? 90 : 235)
        }
    } else {
      for (let i = 0; i < S * S; i++) {
        const x = i % S
        const y = Math.floor(i / S)
        const weave = kind === 'cloth' ? ((x >> 1) + (y >> 1)) % 2 === 0 ? 40 : -40 : 0
        put(i, 150 + weave + (rnd() - 0.5) * 90)
      }
    }
    g.putImageData(id, 0, 0)
    const t = new THREE.CanvasTexture(cv)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.colorSpace = kind !== 'cloth' && kind !== 'soft' ? THREE.SRGBColorSpace : THREE.NoColorSpace
    t.anisotropy = 8
    this.textures.set(kind, t)
    return t
  }

  dispose() {
    for (const m of this.cache.values()) m.dispose()
    for (const t of this.textures.values()) t.dispose()
    this.screen.dispose()
  }
}
