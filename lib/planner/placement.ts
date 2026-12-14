/**
 * Room planner geometry: where the seats, speakers and subwoofers go.
 *
 * Coordinates (feet), seen from above with the display wall at the top:
 *   x runs across the display wall, 0 at its left end (facing the screen).
 *   y is depth away from the display wall, 0 at the wall.
 *   z is height off the floor.
 * Azimuths are degrees from straight ahead at the main seat, positive to the
 * right. Ear-level speakers are aimed by Dolby's published home theater
 * angles and placed where that line from the main seat meets a wall; height
 * speakers go on the ceiling at Dolby's elevation angles.
 *
 * Pure functions: unit-tested in placement.test.ts.
 */
import { maxDisplayWidthIn, screenHeightFromDiagonal, screenWidthFromDiagonal, type Aspect } from "../build/geometry";
import { parseLayout } from "../catalog/layout";

// ---------------------------------------------------------------------------
// Assumptions
// ---------------------------------------------------------------------------

/** Seated ear height, feet (40 in: a typical sofa or theater recliner). */
export const EAR_HEIGHT_FT = 40 / 12;
/** Front speakers stand about a foot out from the display wall. */
export const FRONT_INSET_FT = 1;
/** On-wall speakers and subs sit this far off the side and back walls. */
export const WALL_INSET_FT = 0.25;
/** Subwoofers sit this far off the walls they are against. */
export const SUB_INSET_FT = 0.75;
/** Width of one seat, feet (30 in theater seat or recliner). */
export const SEAT_WIDTH_FT = 2.5;
/** Seat depth for drawing, feet. */
export const SEAT_DEPTH_FT = 2.75;
/** Row to row spacing, feet (72 in leaves room for recliners). */
export const ROW_PITCH_FT = 6;
/** Riser height added per row behind the first, feet. */
export const RISER_STEP_FT = 1;
/** Lowest a screen's bottom edge should sit, feet off the floor. */
export const MIN_SCREEN_BOTTOM_FT = 18 / 12;
/** Gap kept between a screen's top edge and the ceiling, feet. */
export const SCREEN_TOP_GAP_FT = 4 / 12;
/** Ear-level speakers closer than this to the main seat (across the floor) are flagged. */
export const MIN_SPEAKER_GAP_FT = 2;
/** SMPTE EG-18: keep the top of the image within 35 degrees above eye level. */
export const MAX_VERTICAL_ANGLE_DEG = 35;

// ---------------------------------------------------------------------------
// Dolby angles
// ---------------------------------------------------------------------------

export type SpeakerGroup = "front" | "center" | "wide" | "surround" | "rear" | "height";

export type AngleSpec = {
  /** Where we aim it. */
  target: number;
  /** Dolby's recommended range. */
  min: number;
  max: number;
};

/**
 * Azimuths for ear-level speakers and elevations for overhead ones, from
 * Dolby's home theater speaker placement guidelines. Overhead elevations run
 * front to back over the listener: 45 is 45 degrees up in front, 135 is 45
 * degrees up behind.
 */
export const DOLBY = {
  front: { target: 30, min: 22, max: 30 },
  center: { target: 0, min: 0, max: 0 },
  wide: { target: 60, min: 50, max: 70 },
  /** Surrounds in a 5-channel bed. */
  surround5: { target: 115, min: 110, max: 120 },
  /** Side surrounds in a 7- or 9-channel bed. */
  surround7: { target: 100, min: 90, max: 110 },
  rear: { target: 142, min: 135, max: 150 },
  topFront: { target: 45, min: 30, max: 55 },
  topMiddle: { target: 80, min: 65, max: 100 },
  topRear: { target: 135, min: 125, max: 150 },
} as const satisfies Record<string, AngleSpec>;

// ---------------------------------------------------------------------------
// Room
// ---------------------------------------------------------------------------

export type DisplayWall = "short" | "long";

export type RoomInput = {
  /** One wall, feet. */
  widthFt: number;
  /** The other wall, feet. */
  lengthFt: number;
  heightFt: number;
  /** Main seat (ears) to the display wall, feet. */
  seatDistanceFt: number;
  rows: number;
  seatsPerRow: number;
  displayWall: DisplayWall;
};

/** The room seen from the screen: how wide the display wall is and how deep the room runs. */
export type RoomFrame = {
  /** Width of the display wall, feet. */
  frontWidthFt: number;
  /** Display wall to back wall, feet. */
  depthFt: number;
  heightFt: number;
};

export function roomFrame(room: Pick<RoomInput, "widthFt" | "lengthFt" | "heightFt" | "displayWall">): RoomFrame {
  const short = Math.min(room.widthFt, room.lengthFt);
  const long = Math.max(room.widthFt, room.lengthFt);
  return room.displayWall === "long"
    ? { frontWidthFt: long, depthFt: short, heightFt: room.heightFt }
    : { frontWidthFt: short, depthFt: long, heightFt: room.heightFt };
}

export type Point = { x: number; y: number };

const rad = (deg: number) => (deg * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Azimuth (degrees, + to the right) of point `p` from `from`. */
export function azimuthOf(from: Point, p: Point): number {
  return deg(Math.atan2(p.x - from.x, from.y - p.y));
}

/**
 * Where a line from `from` at `azimuthDeg` meets the box, or null when `from`
 * is outside it. Straight ahead is toward y = minY.
 */
export function castToWall(
  from: Point,
  azimuthDeg: number,
  box: { minX: number; maxX: number; minY: number; maxY: number },
): Point | null {
  if (from.x < box.minX || from.x > box.maxX || from.y < box.minY || from.y > box.maxY) return null;
  const dx = Math.sin(rad(azimuthDeg));
  const dy = -Math.cos(rad(azimuthDeg));
  let t = Infinity;
  if (dx > 1e-9) t = Math.min(t, (box.maxX - from.x) / dx);
  if (dx < -1e-9) t = Math.min(t, (box.minX - from.x) / dx);
  if (dy > 1e-9) t = Math.min(t, (box.maxY - from.y) / dy);
  if (dy < -1e-9) t = Math.min(t, (box.minY - from.y) / dy);
  if (!Number.isFinite(t)) return { ...from };
  return { x: from.x + dx * t, y: from.y + dy * t };
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

export type ScreenPlacement = {
  diagonalIn: number;
  widthFt: number;
  heightFt: number;
  /** Bottom and top edges, feet off the floor. */
  bottomFt: number;
  topFt: number;
  /** Degrees above eye level to the top edge, from the main seat. */
  topAngleDeg: number;
  /** Image wider than the display wall leaves (1 ft each side). */
  tooWide: boolean;
  /** Image taller than the wall allows between the minimum bottom edge and the ceiling gap. */
  tooTall: boolean;
};

/**
 * Hang the image with eye level about a third of the way up (the usual
 * cinema rule), no lower than 18 in, and at least 4 in under the ceiling.
 */
export function placeScreen(
  diagonalIn: number,
  aspect: Aspect,
  frame: RoomFrame,
  seatDistanceFt: number,
): ScreenPlacement {
  const widthFt = screenWidthFromDiagonal(diagonalIn, aspect) / 12;
  const heightFt = screenHeightFromDiagonal(diagonalIn, aspect) / 12;
  let bottom = Math.max(MIN_SCREEN_BOTTOM_FT, EAR_HEIGHT_FT - heightFt / 3);
  const ceilingLimit = frame.heightFt - SCREEN_TOP_GAP_FT;
  if (bottom + heightFt > ceilingLimit) bottom = Math.max(0, ceilingLimit - heightFt);
  const tooTall = heightFt > ceilingLimit - MIN_SCREEN_BOTTOM_FT + 1e-9;
  const top = bottom + heightFt;
  const topAngleDeg = seatDistanceFt > 0 ? deg(Math.atan2(top - EAR_HEIGHT_FT, seatDistanceFt)) : 90;
  return {
    diagonalIn,
    widthFt,
    heightFt,
    bottomFt: bottom,
    topFt: top,
    topAngleDeg,
    tooWide: widthFt * 12 > maxDisplayWidthIn(frame.frontWidthFt * 12) + 1e-9,
    tooTall,
  };
}

// ---------------------------------------------------------------------------
// Seats
// ---------------------------------------------------------------------------

export type Seat = {
  row: number;
  index: number;
  /** Seat center. */
  x: number;
  y: number;
  /** Floor of the row (riser height), feet. */
  floorFt: number;
  main: boolean;
  /** Part of the seat lies outside the room. */
  outside: boolean;
};

export type SeatingPlan = {
  seats: Seat[];
  main: Point;
  /** Rows (1-based) that run past the back wall. */
  rowsPastBackWall: number[];
  /** Seats per row wider than the room. */
  rowTooWide: boolean;
};

/**
 * Rows centered on the display. The main seat is the middle of the first row,
 * at the seat distance; more rows step back by ROW_PITCH_FT on risers.
 */
export function placeSeats(frame: RoomFrame, seatDistanceFt: number, rows: number, seatsPerRow: number): SeatingPlan {
  const cx = frame.frontWidthFt / 2;
  const seats: Seat[] = [];
  const rowsPastBackWall: number[] = [];
  const rowWidth = seatsPerRow * SEAT_WIDTH_FT;
  const rowTooWide = rowWidth > frame.frontWidthFt;
  for (let r = 0; r < rows; r++) {
    const y = seatDistanceFt + r * ROW_PITCH_FT;
    const pastBack = y + SEAT_DEPTH_FT / 2 > frame.depthFt + 1e-9;
    if (pastBack) rowsPastBackWall.push(r + 1);
    for (let i = 0; i < seatsPerRow; i++) {
      const x = cx - rowWidth / 2 + SEAT_WIDTH_FT * (i + 0.5);
      const outside = pastBack || x - SEAT_WIDTH_FT / 2 < -1e-9 || x + SEAT_WIDTH_FT / 2 > frame.frontWidthFt + 1e-9;
      seats.push({
        row: r + 1,
        index: i,
        x,
        y,
        floorFt: r * RISER_STEP_FT,
        main: r === 0 && Math.abs(x - cx) < SEAT_WIDTH_FT / 2 - 1e-9,
        outside,
      });
    }
  }
  return { seats, main: { x: cx, y: seatDistanceFt }, rowsPastBackWall, rowTooWide };
}

// ---------------------------------------------------------------------------
// Speakers
// ---------------------------------------------------------------------------

export type SpeakerId =
  | "L"
  | "C"
  | "R"
  | "Lw"
  | "Rw"
  | "Ls"
  | "Rs"
  | "Lrs"
  | "Rrs"
  | "Ltf"
  | "Rtf"
  | "Ltm"
  | "Rtm"
  | "Ltr"
  | "Rtr";

export type PlacedSpeaker = {
  id: SpeakerId;
  label: string;
  group: SpeakerGroup;
  /** Overhead (in or on the ceiling). */
  overhead: boolean;
  x: number;
  y: number;
  z: number;
  /** Dolby's angle for it: azimuth for ear-level, elevation for overhead. */
  spec: AngleSpec;
  /**
   * The angle it actually lands at from the main seat, unsigned: azimuth for
   * ear-level speakers; for overhead ones, the side-view elevation (see
   * `place` in placeSpeakers).
   */
  angleDeg: number;
  /** Ear to speaker, feet. */
  distanceFt: number;
  /** Inside Dolby's range. */
  inRange: boolean;
  /** Within MIN_SPEAKER_GAP_FT of the listener's head across the floor (a seat jammed against a wall). */
  tooClose: boolean;
  /** In range and not too close. */
  ok: boolean;
};

const LABELS: Record<SpeakerId, string> = {
  L: "Front left",
  C: "Center",
  R: "Front right",
  Lw: "Front wide left",
  Rw: "Front wide right",
  Ls: "Surround left",
  Rs: "Surround right",
  Lrs: "Rear surround left",
  Rrs: "Rear surround right",
  Ltf: "Top front left",
  Rtf: "Top front right",
  Ltm: "Top middle left",
  Rtm: "Top middle right",
  Ltr: "Top rear left",
  Rtr: "Top rear right",
};

export function speakerLabel(id: SpeakerId): string {
  return LABELS[id];
}

/** Which channels a layout has, front to back. Bed 4 is L/R plus surrounds. */
export function channelsFor(layout: string): SpeakerId[] {
  const p = parseLayout(layout);
  if (p === null) return [];
  const hasCenter = p.bed % 2 === 1;
  const sides = p.bed - (hasCenter ? 1 : 0) - 2;
  const out: SpeakerId[] = ["L"];
  if (hasCenter) out.push("C");
  out.push("R");
  if (sides >= 6) out.push("Lw", "Rw");
  if (sides >= 2) out.push("Ls", "Rs");
  if (sides >= 4) out.push("Lrs", "Rrs");
  if (p.heights === 2) out.push("Ltm", "Rtm");
  if (p.heights === 4) out.push("Ltf", "Rtf", "Ltr", "Rtr");
  if (p.heights >= 6) out.push("Ltf", "Rtf", "Ltm", "Rtm", "Ltr", "Rtr");
  return out;
}

export type SpeakerPlan = {
  speakers: PlacedSpeaker[];
  /** Front L/R azimuth we aimed for (flanking the screen inside Dolby's range). */
  frontTargetDeg: number;
  /** The image is wider than Dolby's front arc: the fronts land behind it. */
  frontsBehindScreen: boolean;
};

const inRange = (a: number, s: AngleSpec) => a >= s.min - 0.5 && a <= s.max + 0.5;

/**
 * Place every speaker in a layout around the main seat.
 *
 * Fronts flank the image: aimed 2.5 degrees outside its edge, held to
 * Dolby's 22 to 30 degrees. Ear-level speakers then go where their line from
 * the main seat meets a wall; overhead speakers line up with the fronts
 * across the room and sit on the ceiling at their elevation angle.
 */
export function placeSpeakers(
  layout: string,
  frame: RoomFrame,
  main: Point,
  screenWidthFt: number,
): SpeakerPlan {
  const ids = channelsFor(layout);
  const p = parseLayout(layout);
  const bedSides = p ? p.bed - (p.bed % 2 === 1 ? 1 : 0) - 2 : 0;
  const box = {
    minX: WALL_INSET_FT,
    maxX: frame.frontWidthFt - WALL_INSET_FT,
    minY: Math.min(FRONT_INSET_FT, main.y),
    maxY: frame.depthFt - WALL_INSET_FT,
  };
  // Keep the seat inside the box even if it is pushed against a wall.
  const seat: Point = {
    x: Math.min(Math.max(main.x, box.minX), box.maxX),
    y: Math.min(Math.max(main.y, box.minY), box.maxY),
  };
  const toFront = Math.max(seat.y - box.minY, 0.01);
  const edgeDeg = deg(Math.atan2(screenWidthFt / 2, toFront));
  const frontTargetDeg = Math.min(Math.max(edgeDeg + 2.5, DOLBY.front.min), DOLBY.front.max);
  const frontsBehindScreen = edgeDeg > DOLBY.front.max;

  const surroundSpec = bedSides >= 4 ? DOLBY.surround7 : DOLBY.surround5;
  const azimuthSpec: Partial<Record<SpeakerId, AngleSpec>> = {
    L: { ...DOLBY.front, target: frontTargetDeg },
    R: { ...DOLBY.front, target: frontTargetDeg },
    C: DOLBY.center,
    Lw: DOLBY.wide,
    Rw: DOLBY.wide,
    Ls: surroundSpec,
    Rs: surroundSpec,
    Lrs: DOLBY.rear,
    Rrs: DOLBY.rear,
  };

  const speakers: PlacedSpeaker[] = [];
  const earH = EAR_HEIGHT_FT;
  const place = (id: SpeakerId, x: number, y: number, z: number, spec: AngleSpec, overhead: boolean) => {
    const dx = x - main.x;
    const dy = y - main.y;
    const dz = z - earH;
    let angleDeg: number;
    if (overhead) {
      // Side-view elevation: the angle in the front-to-back plane through the
      // listener, 90 straight up, past 90 behind. That is how Dolby's
      // guidelines draw and specify top speakers (top middle runs 65-100,
      // which no true elevation can reach), so the side-to-side offset of a
      // speaker in line with the fronts is left out on purpose. Its true
      // elevation, atan2(dz, hypot(dx, dy)), is lower in a wide room.
      angleDeg = deg(Math.atan2(Math.max(dz, 0), -dy));
    } else {
      angleDeg = Math.abs(azimuthOf(main, { x, y }));
    }
    const tooClose = !overhead && Math.hypot(dx, dy) < MIN_SPEAKER_GAP_FT;
    const within = inRange(angleDeg, spec);
    speakers.push({
      id,
      label: LABELS[id],
      group: groupOf(id),
      overhead,
      x,
      y,
      z,
      spec,
      angleDeg,
      distanceFt: Math.hypot(dx, dy, dz),
      inRange: within,
      tooClose,
      ok: within && !tooClose,
    });
  };

  for (const id of ids) {
    const spec = azimuthSpec[id];
    if (!spec) continue;
    const sign = id.startsWith("L") ? -1 : 1;
    const az = id === "C" ? 0 : sign * spec.target;
    const hit = castToWall(seat, az, box) ?? seat;
    place(id, hit.x, hit.y, earH, spec, false);
  }

  // Overhead: in line with the fronts across the room, on the ceiling.
  const front = speakers.find((s) => s.id === "L");
  const lateral = front ? Math.abs(main.x - front.x) : frame.frontWidthFt / 4;
  const rise = Math.max(frame.heightFt - earH, 0.01);
  const overhead: [SpeakerId, AngleSpec][] = [];
  for (const id of ids) {
    if (id === "Ltf" || id === "Rtf") overhead.push([id, DOLBY.topFront]);
    if (id === "Ltm" || id === "Rtm") overhead.push([id, DOLBY.topMiddle]);
    if (id === "Ltr" || id === "Rtr") overhead.push([id, DOLBY.topRear]);
  }
  for (const [id, spec] of overhead) {
    const sign = id.startsWith("L") ? -1 : 1;
    // Elevation e over the front horizon: forward offset = rise / tan(e).
    const forward = rise / Math.tan(rad(spec.target));
    const y = clamp(main.y - forward, WALL_INSET_FT, box.maxY);
    const x = clamp(main.x + sign * lateral, box.minX, box.maxX);
    place(id, x, y, frame.heightFt, spec, true);
  }

  return { speakers, frontTargetDeg, frontsBehindScreen };
}

function clamp(v: number, lo: number, hi: number) {
  return Math.min(Math.max(v, lo), hi);
}

function groupOf(id: SpeakerId): SpeakerGroup {
  switch (id) {
    case "L":
    case "R":
      return "front";
    case "C":
      return "center";
    case "Lw":
    case "Rw":
      return "wide";
    case "Ls":
    case "Rs":
      return "surround";
    case "Lrs":
    case "Rrs":
      return "rear";
    default:
      return "height";
  }
}

// ---------------------------------------------------------------------------
// Subwoofers
// ---------------------------------------------------------------------------

export type SubSpot = { x: number; y: number; where: string };

export type SubPlan = {
  subs: SubSpot[];
  /** One line on why these spots. */
  advice: string;
};

/**
 * Starting spots by sub count, after Harman's multi-sub research (Welti):
 * one sub at the middle of the front wall (the null of the odd width modes;
 * a corner gives more output but boomier bass), two on the front wall at the
 * quarter points, four at the middle of each wall for the most even bass
 * seat to seat. Then fine-tune with the sub crawl.
 */
export function placeSubs(count: number, frame: RoomFrame): SubPlan {
  const W = frame.frontWidthFt;
  const D = frame.depthFt;
  const i = SUB_INSET_FT;
  if (count <= 0) return { subs: [], advice: "" };
  if (count === 1) {
    return {
      subs: [{ x: W / 2, y: i, where: "Front wall, middle" }],
      advice:
        "The middle of the front wall keeps the odd width modes quiet, so bass is more even across a row. A front corner gives the most output but boomier bass; try both, then run the sub crawl.",
    };
  }
  if (count === 2) {
    return {
      subs: [
        { x: W / 4, y: i, where: "Front wall, left quarter" },
        { x: (3 * W) / 4, y: i, where: "Front wall, right quarter" },
      ],
      advice: "Two subs at the front wall's quarter points cancel the room's first width mode, so bass is more even across a row.",
    };
  }
  if (count === 3) {
    return {
      subs: [
        { x: W / 4, y: i, where: "Front wall, left quarter" },
        { x: (3 * W) / 4, y: i, where: "Front wall, right quarter" },
        { x: W / 2, y: D - i, where: "Back wall, middle" },
      ],
      advice: "Quarter points up front plus one on the back wall smooth both width and length modes.",
    };
  }
  return {
    subs: [
      { x: W / 2, y: i, where: "Front wall, middle" },
      { x: W / 2, y: D - i, where: "Back wall, middle" },
      { x: i, y: D / 2, where: "Left wall, middle" },
      { x: W - i, y: D / 2, where: "Right wall, middle" },
    ],
    advice: "One sub in the middle of each wall gives the most even bass from seat to seat.",
  };
}

export const SUB_CRAWL =
  "Sub crawl: put the sub in the main seat, play a bass sweep or a bass-heavy scene, then crawl along the walls where a sub could go. Where the bass sounds fullest and most even is where the sub goes.";

// ---------------------------------------------------------------------------
// Side view helpers
// ---------------------------------------------------------------------------

/** Elevation of a point above the ear at the main seat, degrees (0 = level). */
export function elevationFromSeat(seatY: number, y: number, z: number): number {
  return deg(Math.atan2(z - EAR_HEIGHT_FT, Math.abs(seatY - y)));
}
