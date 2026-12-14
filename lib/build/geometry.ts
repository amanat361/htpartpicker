/**
 * Screen, seating and projection geometry. Pure functions shared by the
 * compatibility engine, the room planner and the guided builder.
 *
 * Units: screen sizes and widths in inches, room distances in feet.
 */

export type Aspect = "16:9" | "2.35:1" | "4:3" | (string & {});

/** Viewing-angle reference points, in degrees of horizontal field of view. */
export const VIEWING_ANGLE = {
  /** Below this the screen feels like a TV across the room. */
  tooSmall: 25,
  /** SMPTE EG-18: minimum 30 degrees from the seat. */
  smpteMin: 30,
  /** THX: 36 degrees from the last row, 40 degrees recommended. */
  thxIdeal: 40,
  /** Past this you start moving your eyes to follow the action. */
  immersive: 50,
  /** Past this you turn your head; front-row-of-IMAX territory. */
  tooBig: 60,
} as const;

/**
 * Wall left free on each side of a TV or screen, inches: room for a front
 * speaker beside the image. The room planner flags a wider display, and the
 * guided builder never picks one.
 */
export const DISPLAY_SIDE_MARGIN_IN = 16;

/** Widest display a front wall takes, inches, keeping DISPLAY_SIDE_MARGIN_IN free each side. */
export function maxDisplayWidthIn(wallWidthIn: number): number {
  return wallWidthIn - 2 * DISPLAY_SIDE_MARGIN_IN;
}

/** Width / height of an aspect ratio ("16:9" -> 1.777). Unknown -> 16:9. */
export function aspectRatio(aspect: Aspect | number): number {
  if (typeof aspect === "number" && Number.isFinite(aspect) && aspect > 0) return aspect;
  const m = /^\s*(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)\s*$/.exec(String(aspect));
  if (m) {
    const w = Number(m[1]);
    const h = Number(m[2]);
    if (w > 0 && h > 0) return w / h;
  }
  return 16 / 9;
}

/** Image width in inches for a diagonal and aspect. */
export function screenWidthFromDiagonal(diagonalIn: number, aspect: Aspect | number = "16:9"): number {
  const r = aspectRatio(aspect);
  return (diagonalIn * r) / Math.sqrt(1 + r * r);
}

/** Image height in inches for a diagonal and aspect. */
export function screenHeightFromDiagonal(diagonalIn: number, aspect: Aspect | number = "16:9"): number {
  const r = aspectRatio(aspect);
  return diagonalIn / Math.sqrt(1 + r * r);
}

/** Diagonal in inches of an image of the given width and aspect. */
export function diagonalFromWidth(widthIn: number, aspect: Aspect | number = "16:9"): number {
  const r = aspectRatio(aspect);
  return (widthIn * Math.sqrt(1 + r * r)) / r;
}

/** Horizontal angle (degrees) an image of `widthIn` fills from `distanceFt` away. */
export function viewingAngleDeg(widthIn: number, distanceFt: number): number {
  if (!(distanceFt > 0) || !(widthIn > 0)) return 0;
  return (2 * Math.atan(widthIn / 2 / (distanceFt * 12)) * 180) / Math.PI;
}

/** Image width in inches that fills `angleDeg` from `distanceFt`. */
export function widthForViewingAngle(angleDeg: number, distanceFt: number): number {
  return 2 * distanceFt * 12 * Math.tan((angleDeg * Math.PI) / 360);
}

/** Seat distance in feet at which an image of `widthIn` fills `angleDeg`. */
export function distanceForViewingAngle(widthIn: number, angleDeg: number): number {
  return widthIn / 2 / Math.tan((angleDeg * Math.PI) / 360) / 12;
}

export type ScreenSizeRecommendation = {
  /** SMPTE 30 degree minimum, diagonal inches. */
  minIn: number;
  /** THX 40 degree recommendation, diagonal inches. */
  idealIn: number;
  /** 50 degrees: the immersive upper end most people are comfortable with. */
  maxIn: number;
};

/**
 * Diagonal sizes for a seat distance: SMPTE minimum (30 degrees), THX ideal
 * (40 degrees) and an immersive maximum (50 degrees).
 */
export function recommendedScreenSize(
  seatDistanceFt: number,
  aspect: Aspect | number = "16:9",
): ScreenSizeRecommendation {
  const diag = (deg: number) => diagonalFromWidth(widthForViewingAngle(deg, seatDistanceFt), aspect);
  return {
    minIn: diag(VIEWING_ANGLE.smpteMin),
    idealIn: diag(VIEWING_ANGLE.thxIdeal),
    maxIn: diag(VIEWING_ANGLE.immersive),
  };
}

export type ThrowRange = {
  /** Lens-to-screen distance at the widest zoom, feet. */
  minFt: number;
  /** Lens-to-screen distance at the longest zoom, feet. */
  maxFt: number;
  /** Width of the image being thrown, inches. */
  imageWidthIn: number;
};

/**
 * Lens-to-screen distance range for a projector filling a screen.
 * Throw ratio = distance / image width. A 16:9 projector fills a 2.35:1 or
 * 4:3 screen edge to edge horizontally (letterboxed), so the screen width is
 * the image width in every case.
 */
export function throwDistanceRange(
  projector: { throwRatioMin: number; throwRatioMax: number },
  diagonalIn: number,
  aspect: Aspect | number = "16:9",
): ThrowRange {
  const width = screenWidthFromDiagonal(diagonalIn, aspect);
  const lo = Math.min(projector.throwRatioMin, projector.throwRatioMax);
  const hi = Math.max(projector.throwRatioMin, projector.throwRatioMax);
  return { minFt: (lo * width) / 12, maxFt: (hi * width) / 12, imageWidthIn: width };
}

/** Largest diagonal a projector can fill from `distanceFt` (widest zoom). */
export function maxDiagonalForThrow(
  throwRatioMin: number,
  distanceFt: number,
  aspect: Aspect | number = "16:9",
): number {
  if (!(throwRatioMin > 0)) return 0;
  return diagonalFromWidth((distanceFt * 12) / throwRatioMin, aspect);
}

/** Screen area in square feet. */
export function screenAreaSqFt(diagonalIn: number, aspect: Aspect | number = "16:9"): number {
  return (screenWidthFromDiagonal(diagonalIn, aspect) * screenHeightFromDiagonal(diagonalIn, aspect)) / 144;
}

/**
 * Screen luminance in foot-lamberts: lumens x gain / lit area (sq ft).
 * Pass the area actually lit: a 16:9 projector on a 2.35:1 screen lights a
 * 16:9 frame as wide as the screen, so callers convert first.
 * Reference: ~16 fL is the SMPTE target for a dark room, 12 fL is dim.
 */
export function footLamberts(
  lumens: number,
  diagonalIn: number,
  aspect: Aspect | number = "16:9",
  gain = 1,
): number {
  const area = screenAreaSqFt(diagonalIn, aspect);
  if (!(area > 0)) return 0;
  return (lumens * gain) / area;
}

/** Lumens needed to reach `targetFl` on a screen. */
export function lumensForFootLamberts(
  targetFl: number,
  diagonalIn: number,
  aspect: Aspect | number = "16:9",
  gain = 1,
): number {
  return (targetFl * screenAreaSqFt(diagonalIn, aspect)) / gain;
}

/**
 * Rough peak SPL (dB) at the seat from a pair of speakers:
 * sensitivity + 10 log10(watts) - 20 log10(distance in m) + 3 dB for two
 * speakers. Ignores room gain and power compression, which roughly cancel.
 */
export function peakSplDb(sensitivityDb: number, watts: number, distanceFt: number, speakers = 2): number {
  const meters = Math.max(distanceFt * 0.3048, 1);
  return sensitivityDb + 10 * Math.log10(Math.max(watts, 0.001)) - 20 * Math.log10(meters) + 10 * Math.log10(speakers);
}
