/**
 * A product as a drawing: a small JSON recipe that lib/room3d/build.ts turns into a 3D model.
 * docs/3d-models.md explains how to write one.
 *
 * Inches. x runs left to right from the product's middle, y up from the floor it stands on, z toward
 * the viewer from the middle of its depth. The front of the product is the plane z = depth / 2.
 */

/**
 * '$cab' | '$baffle' | '$cone' | '$ring' | '$trim' | '$grille' (what the chosen finish says),
 * a name from PALETTE in materials.ts ('black-ash', 'copper'), or a color with a surface:
 * '#8a5a3c wood', '#c0c4c8 metal', '#101012 gloss', '#ffffff matte', '#5aa0ff glow'.
 */
export type Mat = string

export type Finish = {
  /** The maker's name for it, as in data/photos: "Satin Black". */
  name: string
  cab?: Mat
  baffle?: Mat
  cone?: Mat
  ring?: Mat
  trim?: Mat
  grille?: Mat
}

type Placed = { x?: number; y?: number; z?: number; /** Turn, degrees: rx leans back, ry turns, rz rolls. */ rx?: number; ry?: number; rz?: number; m?: Mat }

/** Solid shapes. x/z are the middle, y is the underside. Left-out sizes come from the product's size. */
export type Body =
  /** A box. r rounds every edge, cr rounds the four corners seen from the front (default r). */
  | ({ k: 'box'; w?: number; h?: number; d?: number; r?: number; cr?: number } & Placed)
  /** An outline seen from above, [[x, z], ...] going round, h tall. smooth curves it through the points. */
  | ({ k: 'plan'; pts: [number, number][]; h?: number; r?: number; smooth?: boolean } & Placed)
  /** An outline seen from the right side, [[z, y], ...], w wide. */
  | ({ k: 'side'; pts: [number, number][]; w?: number; r?: number; smooth?: boolean } & Placed)
  /** An outline seen from the front, [[x, y], ...], d deep. */
  | ({ k: 'face'; pts: [number, number][]; d?: number; r?: number; smooth?: boolean } & Placed)
  /** A profile [[radius, y], ...] spun about the vertical: cylinders, domes, round feet. */
  | ({ k: 'turn'; pts: [number, number][] } & Placed)
  /** A round bar between two points. */
  | { k: 'rod'; from: [number, number, number]; to: [number, number, number]; d: number; m?: Mat }

type OnFace = {
  /** Where, once per copy. Front and back: [x, y]. Top: [x, z]. Left and right sides: [z, y]. */
  at: [number, number][]
  /** Which face (default front). 'sides' puts it on both sides. 'slant' is the leaning face of an up-firing module. */
  f?: 'front' | 'back' | 'top' | 'left' | 'right' | 'sides' | 'slant'
  /** Push out from the face (negative sinks it). */
  z?: number
}

/** Things on a face. d is a diameter. Drivers and ports cut a real hole when they are on the front. */
export type Part = OnFace &
  (
    /** A cone driver; d is the outside of its frame. */
    | {
        k: 'woofer'
        d: number
        cone?: Mat
        ring?: Mat
        /** Rubber surround (default black). */
        roll?: Mat
        /** Middle of the cone: a dome (default), an inward dish, a bullet phase plug, or nothing. */
        cap?: 'dome' | 'dish' | 'bullet' | 'none'
        capD?: number
        capM?: Mat
        /** How deep the cone goes, as a share of its radius (default 0.4; 0.1 is a flat radiator). */
        deep?: number
        /** Width of the trim ring, as a share of the radius (default 0.13; 0 hides it). */
        rim?: number
        /** Width of the rubber surround, as a share of the radius (default 0.13). */
        rollW?: number
        /** Bolts around the ring; raised lines across the cone; notches around the surround. */
        screws?: number
        ribs?: number
        pleats?: number
      }
    /** KEF Uni-Q and other coaxials: a cone with a tweeter and waveguide in its middle. */
    | { k: 'coax'; d: number; cone?: Mat; ring?: Mat; roll?: Mat; tweeter?: Mat; rim?: number; rollW?: number; screws?: number; ribs?: number; pleats?: number; /** Tweeter and waveguide, as a share of the radius (default 0.3). */ tw?: number }
    /** A dome tweeter; plate is the diameter of its faceplate. */
    | { k: 'tweeter'; d: number; plate?: number; m?: Mat; plateM?: Mat; /** Protective grille over it. */ mesh?: Mat }
    /** A flared horn or waveguide with a tweeter at the bottom. round: 0 square, 1 round. */
    | { k: 'horn'; w: number; h: number; deep?: number; round?: number; m?: Mat; tip?: Mat }
    /** A pleated ribbon, AMT or folded-motion tweeter. */
    | { k: 'ribbon'; w: number; h: number; m?: Mat; frame?: Mat }
    /** A bass port: round (d) or a slot (w, h). */
    | { k: 'port'; d?: number; w?: number; h?: number; ring?: Mat }
    /** A flat plate, window, strip, badge or button: t thick, r corner radius. */
    | { k: 'panel'; w: number; h: number; t?: number; r?: number; m?: Mat }
    /** A cloth or metal grille: like a panel, with a soft edge. */
    | { k: 'grille'; w: number; h: number; t?: number; r?: number; m?: Mat }
    /** A knob or round button standing out by t. */
    | { k: 'knob'; d: number; t?: number; m?: Mat; ring?: Mat }
    /** Lettering, h tall. */
    | { k: 'label'; text: string; h: number; m?: Mat; weight?: number; space?: number; font?: 'sans' | 'serif' }
    /** The lit picture on a TV or projector screen. */
    | { k: 'picture'; w: number; h: number }
    /** Projector lens. */
    | { k: 'lens'; d: number; ring?: Mat }
  )

export type Recipe = {
  /** Width, height, depth of the whole product, feet included. */
  size: [number, number, number]
  /** Default: one plain box of the product's size, standing on its feet. */
  bodies?: Body[]
  /** A separate front board, t thick, in front of the first body. */
  baffle?: { t: number; m?: Mat; w?: number; h?: number; r?: number; cr?: number; y?: number }
  parts?: Part[]
  feet?: { h: number; k?: 'pads' | 'spikes' | 'plinth' | 'outriggers'; m?: Mat; /** How far in from the corners. */ inset?: number; d?: number }
  /** Which way wood grain runs: up ('y') or across ('x'). Default: across on wide, low products. */
  grain?: 'x' | 'y'
  /** First is the default. */
  finishes?: Finish[]
}

/**
 * What data/models/*.json holds per slug: a full recipe, or another product's drawing with changes.
 * `like` stretches the other drawing to this product's own size and keeps drivers round.
 */
export type RecipeEntry = Recipe | ({ like: string } & Partial<Recipe>)

/** How sure the model is: drawn for it, drawn for a sibling, from its spec sheet, or a plain stand-in. */
export type ModelLevel = 'own' | 'sibling' | 'specs' | 'basic'

export type Model = { recipe: Recipe; level: ModelLevel }
