/**
 * Room planner inputs: defaults, validation, and conversion to and from the
 * build's saved room (convex/schema.ts `vRoom`).
 *
 * Saved room contract: `widthFt` is the width of the wall the display is on
 * and `lengthFt` is the depth from that wall to the back wall, so the compat
 * engine's throw check (which reads lengthFt as depth) is right whichever wall
 * holds the display. `displayWall` records "short" or "long".
 */
import { DEFAULT_LAYOUT, isValidLayout } from "../catalog/layout";
import { roomFrame, type DisplayWall, type RoomInput } from "./placement";
import { SIZE_MAX_IN, SIZE_MIN_IN, clampSize } from "./screen";
import type { UnitSystem } from "./units";

export type DisplayType = "tv" | "projector";

export type PlannerState = RoomInput & {
  displayType: DisplayType;
  /** Chosen diagonal, inches. */
  sizeIn: number;
  layout: string;
  units: UnitSystem;
};

/** Layouts the planner draws, smallest to largest (no soundbar setup). */
export const PLANNER_LAYOUTS: readonly string[] = [
  "2.0",
  "2.1",
  "3.1",
  "5.1",
  "5.1.2",
  "5.1.4",
  "7.1",
  "7.1.2",
  "7.1.4",
  "7.2.4",
  "9.2.4",
  "9.4.6",
];

export const DEFAULT_STATE: PlannerState = {
  widthFt: 14,
  lengthFt: 20,
  heightFt: 9,
  seatDistanceFt: 12,
  rows: 1,
  seatsPerRow: 3,
  displayWall: "short",
  displayType: "tv",
  sizeIn: 85,
  layout: DEFAULT_LAYOUT,
  units: "imperial",
};

export const LIMITS = {
  side: { min: 5, max: 60 },
  height: { min: 6, max: 30 },
  rows: { min: 1, max: 6 },
  seatsPerRow: { min: 1, max: 10 },
} as const;

export type FieldError = Partial<Record<"widthFt" | "lengthFt" | "heightFt" | "seatDistanceFt" | "rows" | "seatsPerRow", string>>;

/** Per-field problems, worded for the person. Empty when the room can be drawn. */
export function validate(s: Pick<PlannerState, keyof RoomInput>): FieldError {
  const e: FieldError = {};
  const side = (v: number) => Number.isFinite(v) && v >= LIMITS.side.min && v <= LIMITS.side.max;
  if (!side(s.widthFt)) e.widthFt = `Enter ${LIMITS.side.min} to ${LIMITS.side.max} ft.`;
  if (!side(s.lengthFt)) e.lengthFt = `Enter ${LIMITS.side.min} to ${LIMITS.side.max} ft.`;
  if (!(Number.isFinite(s.heightFt) && s.heightFt >= LIMITS.height.min && s.heightFt <= LIMITS.height.max)) {
    e.heightFt = `Enter ${LIMITS.height.min} to ${LIMITS.height.max} ft.`;
  }
  if (!e.widthFt && !e.lengthFt) {
    const { depthFt } = roomFrame(s);
    if (!(Number.isFinite(s.seatDistanceFt) && s.seatDistanceFt >= 3)) e.seatDistanceFt = "Sit at least 3 ft from the display.";
    else if (s.seatDistanceFt > depthFt - 1) e.seatDistanceFt = "Keep the seat inside the room.";
  } else if (!(Number.isFinite(s.seatDistanceFt) && s.seatDistanceFt >= 3)) {
    e.seatDistanceFt = "Sit at least 3 ft from the display.";
  }
  if (!Number.isInteger(s.rows) || s.rows < LIMITS.rows.min || s.rows > LIMITS.rows.max) e.rows = `${LIMITS.rows.min} to ${LIMITS.rows.max} rows.`;
  if (!Number.isInteger(s.seatsPerRow) || s.seatsPerRow < LIMITS.seatsPerRow.min || s.seatsPerRow > LIMITS.seatsPerRow.max) {
    e.seatsPerRow = `${LIMITS.seatsPerRow.min} to ${LIMITS.seatsPerRow.max} seats.`;
  }
  return e;
}

export function isValid(s: Pick<PlannerState, keyof RoomInput>): boolean {
  return Object.keys(validate(s)).length === 0;
}

// ---------------------------------------------------------------------------
// Saved room
// ---------------------------------------------------------------------------

export type SavedRoom = {
  widthFt: number;
  lengthFt: number;
  heightFt: number;
  seatDistanceFt: number;
  rows: number;
  seatsPerRow: number;
  displayWall?: string;
};

const r2 = (n: number) => Math.round(n * 100) / 100;

/** The build's room for planner inputs: display wall width x depth, oriented. */
export function toSavedRoom(s: RoomInput): SavedRoom {
  const f = roomFrame(s);
  return {
    widthFt: r2(f.frontWidthFt),
    lengthFt: r2(f.depthFt),
    heightFt: r2(s.heightFt),
    seatDistanceFt: r2(s.seatDistanceFt),
    rows: s.rows,
    seatsPerRow: s.seatsPerRow,
    displayWall: s.displayWall,
  };
}

/**
 * Planner inputs from a saved room. Width is the shorter side, length the
 * longer; the display wall says which one the display is on. Rooms saved
 * without a wall are read as width = display wall.
 */
export function fromSavedRoom(room: SavedRoom): RoomInput {
  const wall: DisplayWall =
    room.displayWall === "long" || room.displayWall === "short"
      ? room.displayWall
      : room.widthFt > room.lengthFt
        ? "long"
        : "short";
  return {
    widthFt: Math.min(room.widthFt, room.lengthFt),
    lengthFt: Math.max(room.widthFt, room.lengthFt),
    heightFt: room.heightFt,
    seatDistanceFt: room.seatDistanceFt,
    rows: room.rows,
    seatsPerRow: room.seatsPerRow,
    displayWall: wall,
  };
}

/** Same room, within rounding. */
export function sameRoom(a: SavedRoom | undefined | null, b: SavedRoom): boolean {
  if (!a) return false;
  const near = (x: number, y: number) => Math.abs(x - y) < 0.01;
  return (
    near(a.widthFt, b.widthFt) &&
    near(a.lengthFt, b.lengthFt) &&
    near(a.heightFt, b.heightFt) &&
    near(a.seatDistanceFt, b.seatDistanceFt) &&
    a.rows === b.rows &&
    a.seatsPerRow === b.seatsPerRow &&
    (a.displayWall ?? "short") === (b.displayWall ?? "short")
  );
}

// ---------------------------------------------------------------------------
// Browser storage (per viewer)
// ---------------------------------------------------------------------------

export const STORAGE_KEY = "ht-planner";

/** Parse stored inputs, dropping anything malformed. */
export function parseStored(raw: string | null): Partial<PlannerState> | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const d = data as Record<string, unknown>;
  const out: Partial<PlannerState> = {};
  const num = (k: keyof PlannerState) => {
    const v = d[k];
    if (typeof v === "number" && Number.isFinite(v) && v > 0) (out as Record<string, unknown>)[k] = v;
  };
  num("widthFt");
  num("lengthFt");
  num("heightFt");
  num("seatDistanceFt");
  if (typeof d.rows === "number" && Number.isInteger(d.rows)) out.rows = d.rows;
  if (typeof d.seatsPerRow === "number" && Number.isInteger(d.seatsPerRow)) out.seatsPerRow = d.seatsPerRow;
  if (d.displayWall === "short" || d.displayWall === "long") out.displayWall = d.displayWall;
  if (d.displayType === "tv" || d.displayType === "projector") out.displayType = d.displayType;
  if (typeof d.sizeIn === "number" && d.sizeIn >= SIZE_MIN_IN && d.sizeIn <= SIZE_MAX_IN) out.sizeIn = clampSize(d.sizeIn);
  if (typeof d.layout === "string" && isValidLayout(d.layout) && PLANNER_LAYOUTS.includes(d.layout)) out.layout = d.layout;
  if (d.units === "imperial" || d.units === "metric") out.units = d.units;
  return out;
}

/** The layout the planner shows for a build's layout (a soundbar setup starts at the default). */
export function plannerLayoutFor(buildLayout: string | undefined): string {
  if (buildLayout && PLANNER_LAYOUTS.includes(buildLayout)) return buildLayout;
  if (buildLayout && isValidLayout(buildLayout)) return buildLayout;
  return DEFAULT_LAYOUT;
}
