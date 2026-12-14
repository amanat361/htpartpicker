/**
 * Screen size, TV vs projector, throw distance and browse links for the
 * room planner. Pure; tested in screen.test.ts.
 */
import {
  VIEWING_ANGLE,
  diagonalFromWidth,
  recommendedScreenSize,
  screenWidthFromDiagonal,
  throwDistanceRange,
  viewingAngleDeg,
  widthForViewingAngle,
  type Aspect,
} from "../build/geometry";
import { BACK_CLEARANCE_FT } from "../compat/rules/display";

export { BACK_CLEARANCE_FT };

/** Smallest and largest diagonal the planner offers, inches. */
export const SIZE_MIN_IN = 40;
export const SIZE_MAX_IN = 200;

/** THX: the back row should still see at least 36 degrees. */
export const THX_BACK_ROW_DEG = 36;

export type SizeVerdict = "too-small" | "below-smpte" | "recommended" | "immersive" | "too-big";

export type SizeAdvice = {
  /** SMPTE 30 degree minimum, THX 40 degree, 50 degree immersive edge; diagonal inches. */
  smpteIn: number;
  thxIn: number;
  immersiveIn: number;
  /** Diagonal where the seat sees 25 / 60 degrees (ends of the scale). */
  scaleMinIn: number;
  scaleMaxIn: number;
  chosenIn: number;
  /** Horizontal viewing angle of the chosen size from the main seat. */
  chosenDeg: number;
  verdict: SizeVerdict;
};

export function diagonalForAngle(angleDeg: number, distanceFt: number, aspect: Aspect = "16:9"): number {
  return diagonalFromWidth(widthForViewingAngle(angleDeg, distanceFt), aspect);
}

export function sizeAdvice(seatDistanceFt: number, chosenIn: number, aspect: Aspect = "16:9"): SizeAdvice {
  const r = recommendedScreenSize(seatDistanceFt, aspect);
  const chosenDeg = viewingAngleDeg(screenWidthFromDiagonal(chosenIn, aspect), seatDistanceFt);
  return {
    smpteIn: r.minIn,
    thxIn: r.idealIn,
    immersiveIn: r.maxIn,
    scaleMinIn: diagonalForAngle(VIEWING_ANGLE.tooSmall, seatDistanceFt, aspect),
    scaleMaxIn: diagonalForAngle(VIEWING_ANGLE.tooBig, seatDistanceFt, aspect),
    chosenIn,
    chosenDeg,
    verdict: verdictFor(chosenDeg),
  };
}

export function verdictFor(angleDeg: number): SizeVerdict {
  if (angleDeg < VIEWING_ANGLE.tooSmall) return "too-small";
  if (angleDeg < VIEWING_ANGLE.smpteMin - 0.05) return "below-smpte";
  if (angleDeg <= VIEWING_ANGLE.thxIdeal + 0.05) return "recommended";
  if (angleDeg <= VIEWING_ANGLE.immersive + 0.05) return "immersive";
  return "too-big";
}

/** A starting size: the THX 40 degree size rounded to 5 in, inside the planner's range. */
export function defaultSize(seatDistanceFt: number, aspect: Aspect = "16:9"): number {
  const thx = recommendedScreenSize(seatDistanceFt, aspect).idealIn;
  return clampSize(Math.round(thx / 5) * 5);
}

export function clampSize(sizeIn: number): number {
  return Math.min(Math.max(Math.round(sizeIn), SIZE_MIN_IN), SIZE_MAX_IN);
}

// ---------------------------------------------------------------------------
// TV or projector
// ---------------------------------------------------------------------------

export type DisplayAdvice = {
  /** Which display suits the size best. */
  suits: "tv" | "either" | "projector";
  title: string;
  detail: string;
};

/**
 * Mainstream TVs top out around 98 to 100 in (a handful of 115 in models
 * exist); projectors start to make sense around 100 in and own everything
 * past it.
 */
export function displayAdvice(sizeIn: number): DisplayAdvice {
  if (sizeIn <= 85) {
    return {
      suits: "tv",
      title: "A TV fits this size",
      detail: "TVs at this size are brighter, work with the lights on and need no screen or mounting plan.",
    };
  }
  if (sizeIn <= 100) {
    return {
      suits: "either",
      title: "TV or projector",
      detail:
        "98 and 100 in TVs exist but cost more than most projector and screen pairs at this size. Pick a TV for a bright room, a projector for a dark one.",
    };
  }
  return {
    suits: "projector",
    title: "Projector territory",
    detail: "Very few TVs go past 100 in. A projector and screen is the way to fill this much of your view.",
  };
}

// ---------------------------------------------------------------------------
// Projector throw
// ---------------------------------------------------------------------------

export type ThrowWindow = {
  /** Image width at the chosen size, inches. */
  imageWidthIn: number;
  /** Farthest the lens can sit from the screen, leaving room for the projector body at the back wall, feet. */
  maxThrowFt: number;
  /** Longest throw ratio that still fits the room at this size. */
  maxRatio: number;
};

export function throwWindow(sizeIn: number, depthFt: number, aspect: Aspect = "16:9"): ThrowWindow {
  const imageWidthIn = screenWidthFromDiagonal(sizeIn, aspect);
  const maxThrowFt = Math.max(depthFt - BACK_CLEARANCE_FT, 0);
  return { imageWidthIn, maxThrowFt, maxRatio: imageWidthIn > 0 ? (maxThrowFt * 12) / imageWidthIn : 0 };
}

export type ProjectorFit = {
  /** Lens-to-screen distance range at this size, feet. */
  minFt: number;
  maxFt: number;
  /** Fits: the shortest throw is within the room. */
  fits: boolean;
  /** Ultra short throw: distance is measured from the screen surface, in inches. */
  ust: boolean;
  /** The whole zoom range fits, so any position in it works. */
  fullRange: boolean;
  /**
   * Where to put the lens: a quarter of the way into the zoom range from the
   * short end, capped at what the room allows. Brightness falls 10-20% toward
   * the long end of a zoom, and this leaves zoom either way to fine-tune.
   */
  suggestedFt: number;
  /** The suggested spot relative to the main seat's head (within MOUNT_OVER_SEAT_FT counts as over it). */
  mount: "ahead" | "over" | "behind";
};

/** A lens within this distance of the main seat's head is "over the seat". */
export const MOUNT_OVER_SEAT_FT = 1.5;
/** How far into the zoom range, from the short end, the suggested spot sits. */
const ZOOM_POSITION = 0.25;

export function projectorFit(
  projector: { throwRatioMin: number; throwRatioMax: number; ust?: boolean },
  sizeIn: number,
  depthFt: number,
  seatDistanceFt: number,
  aspect: Aspect = "16:9",
): ProjectorFit {
  const range = throwDistanceRange(projector, sizeIn, aspect);
  const available = Math.max(depthFt - BACK_CLEARANCE_FT, 0);
  const fits = range.minFt <= available + 1e-9;
  const suggestedFt = fits ? Math.min(range.minFt + ZOOM_POSITION * (range.maxFt - range.minFt), available) : range.minFt;
  const ahead = seatDistanceFt - suggestedFt;
  return {
    minFt: range.minFt,
    maxFt: range.maxFt,
    fits,
    ust: projector.ust === true,
    fullRange: range.maxFt <= available + 1e-9,
    suggestedFt,
    mount: ahead > MOUNT_OVER_SEAT_FT ? "ahead" : ahead >= -MOUNT_OVER_SEAT_FT ? "over" : "behind",
  };
}

// ---------------------------------------------------------------------------
// Browse links
// ---------------------------------------------------------------------------

/** TVs between the SMPTE and immersive sizes for the seat. */
export function tvBrowseHref(advice: Pick<SizeAdvice, "smpteIn" | "immersiveIn">): string {
  const lo = Math.max(Math.floor(advice.smpteIn), 1);
  const hi = Math.max(Math.ceil(advice.immersiveIn), lo);
  return `/products/tvs?size=${lo}-${hi}`;
}

/** Projectors whose shortest throw fits the room at this size. */
export function projectorBrowseHref(maxRatio: number): string {
  const r = Math.max(Math.floor(maxRatio * 100) / 100, 0);
  return `/products/projectors?throw=-${r}`;
}

/** Screens within 10 in of the chosen size. */
export function screenBrowseHref(sizeIn: number): string {
  const s = Math.round(sizeIn);
  return `/products/screens?diag=${Math.max(s - 10, 1)}-${s + 10}`;
}
