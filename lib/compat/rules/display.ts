/**
 * Display rules: projector throw, projector and screen pairing, brightness,
 * screen size vs seating distance, and fitting the wall.
 */
import {
  VIEWING_ANGLE,
  diagonalFromWidth,
  distanceForViewingAngle,
  footLamberts,
  maxDiagonalForThrow,
  recommendedScreenSize,
  screenHeightFromDiagonal,
  screenWidthFromDiagonal,
  throwDistanceRange,
  viewingAngleDeg,
} from "../../build/geometry";
import { bool, fmt, issue, num, str, type BuildView } from "../context";
import type { Issue, Product } from "../types";

/** Room left behind the lens for the projector body, cables and a gap, feet. */
export const BACK_CLEARANCE_FT = 2;
/** Calibrated (accurate picture mode) output as a share of rated lumens. */
export const CALIBRATED_LUMEN_FACTOR = 0.7;
/** Foot-lambert targets. */
export const FOOT_LAMBERTS = { dim: 12, target: 16, ambient: 25 } as const;
/** Lowest a screen's bottom edge should sit, inches off the floor. */
const MIN_BOTTOM_EDGE_IN = 18;
/** Clearance between a screen's top edge and the ceiling, inches. */
const TOP_CLEARANCE_IN = 4;

type Image = { diagonalIn: number; widthIn: number; heightIn: number; aspect: string; label: string; product: Product };

/** The image the viewer sees: the screen for projectors, the panel for TVs. */
function imageOf(v: BuildView): Image | null {
  if (v.tv) {
    const size = num(v.tv, "sizeIn");
    if (size === null) return null;
    return {
      diagonalIn: size,
      widthIn: num(v.tv, "widthIn") ?? screenWidthFromDiagonal(size, "16:9"),
      heightIn: num(v.tv, "heightIn") ?? screenHeightFromDiagonal(size, "16:9"),
      aspect: "16:9",
      label: v.tv.name,
      product: v.tv,
    };
  }
  if (v.projector && v.screen) {
    const diag = num(v.screen, "diagonalIn");
    if (diag === null) return null;
    const aspect = str(v.screen, "aspect") ?? "16:9";
    return {
      diagonalIn: diag,
      widthIn: num(v.screen, "widthIn") ?? screenWidthFromDiagonal(diag, aspect),
      heightIn: num(v.screen, "heightIn") ?? screenHeightFromDiagonal(diag, aspect),
      aspect,
      label: `${fmt(diag, 0)}" screen`,
      product: v.screen,
    };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Projector
// ---------------------------------------------------------------------------

export function projectorThrow(v: BuildView): Issue[] {
  const p = v.projector;
  const s = v.screen;
  if (!p || !s) return [];
  const diag = num(s, "diagonalIn");
  const tMin = num(p, "throwRatioMin");
  const tMax = num(p, "throwRatioMax") ?? tMin;
  if (diag === null || tMin === null || tMax === null) return [];
  const aspect = str(s, "aspect") ?? "16:9";
  const range = throwDistanceRange({ throwRatioMin: tMin, throwRatioMax: tMax }, diag, aspect);
  const out: Issue[] = [];
  const products = [p, s];
  const slots = ["display", "screen"] as const;
  const fixed = Math.abs(range.maxFt - range.minFt) < 0.05;
  const size = `${fmt(diag, 0)}"`;

  const maxImage = num(p, "maxImageIn");
  if (maxImage !== null && diag > maxImage) {
    out.push(
      issue(
        "projector-max-image",
        "warning",
        "Screen is bigger than the projector supports",
        `The ${p.name} is rated for images up to ${fmt(maxImage, 0)}"; the ${s.name} is ${size}. Choose a screen of ${fmt(maxImage, 0)}" or less.`,
        { slots: [...slots], products, guide: "projector-throw" },
      ),
    );
  }

  if (bool(p, "ust") === true) {
    const minIn = range.minFt * 12;
    const maxIn = range.maxFt * 12;
    out.push(
      issue(
        "projector-throw",
        "ok",
        fixed ? `Place it ${fmt(minIn, 0)} in from the screen` : `Place it ${fmt(minIn, 0)} to ${fmt(maxIn, 0)} in from the screen`,
        `For a ${size} image the ${p.name} sits ${fixed ? `about ${fmt(minIn, 0)} in` : `${fmt(minIn, 0)} to ${fmt(maxIn, 0)} in`} from the screen surface, measured from the lens. Ultra short throw image size is set by that distance, so place it carefully.`,
        { slots: [...slots], products, guide: "projector-throw" },
      ),
    );
    return out;
  }

  const between = fixed ? `${fmt(range.minFt)} ft` : `${fmt(range.minFt)} to ${fmt(range.maxFt)} ft`;
  const room = v.room;
  if (!room || !(room.lengthFt > 0)) {
    out.push(
      issue(
        "projector-throw",
        "note",
        `Needs ${between} of throw`,
        `For a ${size} image, mount the ${p.name} ${between} from the screen. Add your room in the planner to check it fits.`,
        { slots: [...slots], products, guide: "projector-throw" },
      ),
    );
    return out;
  }
  const available = room.lengthFt - BACK_CLEARANCE_FT;
  if (range.minFt > available) {
    const fit = Math.floor(maxDiagonalForThrow(Math.min(tMin, tMax), Math.max(available, 0), aspect));
    out.push(
      issue(
        "projector-throw",
        "error",
        "Projector needs more throw than the room has",
        `At ${size} the ${p.name} needs at least ${fmt(range.minFt)} ft from lens to screen; your ${fmt(room.lengthFt)} ft room leaves about ${fmt(available)} ft after ${BACK_CLEARANCE_FT} ft for the projector itself. Choose a ${fit}" screen or smaller, or a shorter-throw projector.`,
        { slots: [...slots], products, guide: "projector-throw" },
      ),
    );
    return out;
  }
  out.push(
    issue(
      "projector-throw",
      "ok",
      `Throw distance fits: ${between}`,
      `For a ${size} image, mount the ${p.name} ${between} from the screen; your room allows up to ${fmt(available)} ft.`,
      { slots: [...slots], products, guide: "projector-throw" },
    ),
  );
  return out;
}

export function projectorScreenMatch(v: BuildView): Issue[] {
  const p = v.projector;
  const s = v.screen;
  if (!p || !s) return [];
  const ust = bool(p, "ust");
  const material = str(s, "material");
  const ustOk = bool(s, "ustCompatible");
  const products = [p, s];
  const slots = ["display", "screen"] as const;
  if (ust === true) {
    if (ustOk === true) {
      return [
        issue("screen-type", "ok", "Screen is made for ultra short throw", `The ${s.name} is built for light from below, which suits the ${p.name}.`, {
          slots: [...slots],
          products,
          guide: "projector-throw",
        }),
      ];
    }
    if (material === "ALR") {
      return [
        issue(
          "screen-type",
          "warning",
          "Standard ALR screen with a UST projector",
          `The ${s.name} is an ALR screen for projectors mounted at seat height or above; it sends the ${p.name}'s steep upward light toward the ceiling, so the picture comes out dim and blotchy. Choose a CLR/UST ALR screen.`,
          { slots: [...slots], products, guide: "projector-throw" },
        ),
      ];
    }
    if (ustOk === false) {
      return [
        issue(
          "screen-type",
          "note",
          "Ultra short throw on a regular screen",
          `The ${p.name} works on the ${s.name} in a dark room, but a CLR/UST screen rejects room light and keeps contrast with the lights on.`,
          { slots: [...slots], products, guide: "projector-throw" },
        ),
      ];
    }
    return [];
  }
  if (ust === false && material === "CLR/UST ALR") {
    return [
      issue(
        "screen-type",
        "warning",
        "UST screen with a standard projector",
        `The ${s.name} is a CLR screen built for ultra short throw projectors: its ridges reflect light from below and reject light from above, so the ${p.name} mounted on a ceiling or shelf will look dim and uneven. Choose a matte white or standard ALR screen.`,
        { slots: [...slots], products, guide: "projector-throw" },
      ),
    ];
  }
  return [];
}

export function projectorBrightness(v: BuildView): Issue[] {
  const p = v.projector;
  const s = v.screen;
  if (!p || !s) return [];
  const lumens = num(p, "lumens");
  const diag = num(s, "diagonalIn");
  if (lumens === null || diag === null) return [];
  const gain = num(s, "gain") ?? 1;
  const aspect = str(s, "aspect") ?? "16:9";
  // A 16:9 projector lights a 16:9 frame as wide as the screen.
  const width = num(s, "widthIn") ?? screenWidthFromDiagonal(diag, aspect);
  const frameDiag = diagonalFromWidth(width, "16:9");
  const fl = footLamberts(lumens * CALIBRATED_LUMEN_FACTOR, frameDiag, "16:9", gain);
  const products = [p, s];
  const slots = ["display", "screen"] as const;
  const material = str(s, "material");
  const ambient = material === "ALR" || material === "CLR/UST ALR";
  const basis = `The ${p.name} (${fmt(lumens, 0)} lumens rated) on a ${fmt(diag, 0)}" ${gain.toFixed(Math.round(gain * 100) % 10 === 0 ? 1 : 2)} gain screen gives roughly ${fmt(fl, 0)} fL in an accurate picture mode`;
  const guide = "screen-size-and-distance" as const;
  if (fl < FOOT_LAMBERTS.dim) {
    return [
      issue(
        "projector-brightness",
        "warning",
        "Picture will look dim",
        `${basis}, below the 12 fL floor for a dark room (16 fL is the target). Choose a smaller or higher-gain screen, or a brighter projector.`,
        { slots: [...slots], products, guide },
      ),
    ];
  }
  if (fl < FOOT_LAMBERTS.target) {
    return [
      issue(
        "projector-brightness",
        "note",
        "Bright enough for a dark room only",
        `${basis}, a little under the 16 fL target. Fine with the lights off; HDR and daytime viewing will look flat.`,
        { slots: [...slots], products, guide },
      ),
    ];
  }
  if (ambient && fl < FOOT_LAMBERTS.ambient) {
    return [
      issue(
        "projector-brightness",
        "note",
        "Dim with the lights on",
        `${basis}. That's plenty in a dark room, but a living room with lights on wants 25 fL or more.`,
        { slots: [...slots], products, guide },
      ),
    ];
  }
  return [
    issue("projector-brightness", "ok", `About ${fmt(fl, 0)} fL on screen`, `${basis}, at or above the 16 fL dark-room target.`, {
      slots: [...slots],
      products,
      guide,
    }),
  ];
}

// ---------------------------------------------------------------------------
// Size vs seat and wall
// ---------------------------------------------------------------------------

export function viewingDistance(v: BuildView): Issue[] {
  const room = v.room;
  const img = imageOf(v);
  if (!room || !img || !(room.seatDistanceFt > 0)) return [];
  const d = room.seatDistanceFt;
  const angle = viewingAngleDeg(img.widthIn, d);
  // Reference sizes as diagonals of this image's own shape: a 2.35:1 screen at THX's 40° is a
  // smaller diagonal than a 16:9 one of the same width.
  const rec = recommendedScreenSize(d, img.aspect);
  const slots = v.tv ? (["display"] as const) : (["display", "screen"] as const);
  const products = [v.display, img.product];
  const guide = "screen-size-and-distance" as const;
  const deg = `${fmt(angle, 0)}°`;
  const refs = `SMPTE's minimum is 30° (${fmt(rec.minIn, 0)}") and THX recommends 40° (${fmt(rec.idealIn, 0)}")`;
  if (angle < VIEWING_ANGLE.tooSmall) {
    return [
      issue("viewing-angle", "warning", "Screen is small for your seat", `From ${fmt(d)} ft, the ${img.label} fills ${deg} of your view; ${refs}.`, {
        slots: [...slots],
        products,
        guide,
      }),
    ];
  }
  if (angle < VIEWING_ANGLE.smpteMin) {
    return [
      issue("viewing-angle", "note", "Screen is a bit small for your seat", `From ${fmt(d)} ft, the ${img.label} fills ${deg} of your view; ${refs}.`, {
        slots: [...slots],
        products,
        guide,
      }),
    ];
  }
  if (angle > VIEWING_ANGLE.tooBig) {
    const back = distanceForViewingAngle(img.widthIn, VIEWING_ANGLE.thxIdeal);
    return [
      issue(
        "viewing-angle",
        "warning",
        "Screen is too big for your seat",
        `From ${fmt(d)} ft, the ${img.label} fills ${deg} of your view, so you'll turn your head to follow the action. Sit about ${fmt(back)} ft back for THX's 40°, or go down to about ${fmt(rec.idealIn, 0)}".`,
        { slots: [...slots], products, guide },
      ),
    ];
  }
  if (angle > VIEWING_ANGLE.immersive) {
    return [
      issue(
        "viewing-angle",
        "note",
        "Very immersive screen size",
        `From ${fmt(d)} ft, the ${img.label} fills ${deg} of your view, past THX's 40°. Great for movies; some people find fast games and sports tiring this close.`,
        { slots: [...slots], products, guide },
      ),
    ];
  }
  return [
    issue(
      "viewing-angle",
      "ok",
      "Screen size suits your seat",
      `From ${fmt(d)} ft, the ${img.label} fills ${deg} of your view, between SMPTE's 30° minimum and the immersive 50° end (THX recommends 40°, ${fmt(rec.idealIn, 0)}").`,
      { slots: [...slots], products, guide },
    ),
  ];
}

export function displayFitsWall(v: BuildView): Issue[] {
  const room = v.room;
  const img = imageOf(v);
  if (!room || !img) return [];
  const out: Issue[] = [];
  const wallIn = room.widthFt * 12;
  const slots = v.tv ? (["display"] as const) : (["display", "screen"] as const);
  const products = [img.product];
  const what = v.tv ? `the ${v.tv.name}` : `the ${img.label}`;
  const guide = "screen-size-and-distance" as const;
  if (wallIn > 0) {
    if (img.widthIn > wallIn) {
      out.push(
        issue(
          "display-wall-width",
          "error",
          `${v.tv ? "TV" : "Screen"} is wider than the wall`,
          `${cap(what)} is ${fmt(img.widthIn, 0)} in wide and your front wall is ${fmt(wallIn, 0)} in (${fmt(room.widthFt)} ft). Choose a smaller size.`,
          { slots: [...slots], products, guide },
        ),
      );
    } else {
      const transparent = !v.tv && bool(v.screen, "acousticallyTransparent") === true;
      const front = v.first("front");
      const spkW = num(front, "widthIn") ?? 10;
      const margin = transparent || !front ? 6 : 2 * spkW + 12;
      const left = wallIn - img.widthIn;
      if (left < margin) {
        out.push(
          issue(
            "display-wall-width",
            "warning",
            `Tight fit on a ${fmt(room.widthFt)} ft wall`,
            front && !transparent
              ? `${cap(what)} is ${fmt(img.widthIn, 0)} in wide, leaving ${fmt(left, 0)} in of wall, not enough for the ${front.name} on either side. Go smaller${v.tv ? "" : ", or use an acoustically transparent screen with the speakers behind it"}.`
              : `${cap(what)} is ${fmt(img.widthIn, 0)} in wide on a ${fmt(wallIn, 0)} in wall, leaving ${fmt(left, 0)} in for the frame and trim.`,
            { slots: [...slots, ...(front && !transparent ? (["front"] as const) : [])], products: [...products, ...(transparent ? [] : [front])], guide },
          ),
        );
      }
    }
  }
  const ceilingIn = room.heightFt * 12;
  if (!v.tv && ceilingIn > 0) {
    const bottom = ceilingIn - TOP_CLEARANCE_IN - img.heightIn;
    if (img.heightIn > ceilingIn) {
      out.push(
        issue(
          "screen-height",
          "error",
          "Screen is taller than the ceiling",
          `The ${img.label} is ${fmt(img.heightIn, 0)} in tall and your ceiling is ${fmt(ceilingIn, 0)} in (${fmt(room.heightFt)} ft). Choose a smaller or wider-aspect screen.`,
          { slots: ["screen"], products, guide },
        ),
      );
    } else if (bottom < MIN_BOTTOM_EDGE_IN) {
      out.push(
        issue(
          "screen-height",
          "warning",
          `Screen is tall for a ${fmt(room.heightFt)} ft ceiling`,
          `The ${img.label} is ${fmt(img.heightIn, 0)} in tall, so its bottom edge sits about ${fmt(Math.max(bottom, 0), 0)} in off the floor; heads in front and a center speaker will block the lower edge. Aim for at least ${MIN_BOTTOM_EDGE_IN} in, or go smaller.`,
          { slots: ["screen"], products, guide },
        ),
      );
    }
  }
  return out;
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
