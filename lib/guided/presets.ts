/**
 * Wizard presets and the rules that turn a budget and a room into a display
 * type and a speaker layout when the visitor asks us to pick.
 */
import { parseLayout } from "../catalog/layout";
import type { DisplayChoice, GuidedAnswers, GuidedRoom, PlanKey, Priorities } from "./types";

export const SOUNDBAR = "soundbar";

export const BUDGET_MIN = 1000;
export const BUDGET_MAX = 30000;

export const BUDGET_PRESETS = [
  { value: 1500, label: "$1,500" },
  { value: 3000, label: "$3,000" },
  { value: 6000, label: "$6,000" },
  { value: 12000, label: "$12,000" },
  { value: 25000, label: "$25,000+" },
] as const;

export type RoomPresetKey = "small" | "medium" | "large";

export const ROOM_PRESETS: Record<RoomPresetKey, { label: string; room: GuidedRoom }> = {
  small: {
    label: "Small",
    room: { widthFt: 12, lengthFt: 14, heightFt: 8, seatDistanceFt: 9, rows: 1, seatsPerRow: 3 },
  },
  medium: {
    label: "Medium",
    room: { widthFt: 14, lengthFt: 18, heightFt: 8.5, seatDistanceFt: 11, rows: 1, seatsPerRow: 4 },
  },
  large: {
    label: "Large",
    room: { widthFt: 16, lengthFt: 24, heightFt: 9, seatDistanceFt: 13, rows: 2, seatsPerRow: 4 },
  },
};

/** Layouts offered in the wizard, smallest first. */
export const LAYOUT_CHOICES = [SOUNDBAR, "3.1", "5.1", "5.1.2", "5.1.4", "7.1.2", "7.1.4", "7.2.4"] as const;

export const PLAN_SHARES: readonly { key: PlanKey; label: string; share: number }[] = [
  { key: "value", label: "Best value", share: 0.8 },
  { key: "balanced", label: "Balanced", share: 1 },
  { key: "stretch", label: "Stretch", share: 1.15 },
];

export const NO_PRIORITIES: Priorities = { movies: false, gaming: false, music: false, tidy: false };

export function defaultAnswers(room: GuidedRoom = ROOM_PRESETS.medium.room): GuidedAnswers {
  return {
    budget: 6000,
    room,
    display: "recommend",
    layout: "recommend",
    priorities: { ...NO_PRIORITIES, movies: true },
    owned: { displayId: null, receiverId: null },
  };
}

// ---------------------------------------------------------------------------
// Room checks
// ---------------------------------------------------------------------------

/** Rear surrounds sit behind the seats (Dolby 135-150 degrees), so the seats need room behind them. */
export function rearsFit(room: GuidedRoom): boolean {
  return room.lengthFt - room.seatDistanceFt >= 2.5;
}

/** Overhead speakers want a 7.5 ft ceiling or more (Dolby's guidance for in-ceiling and upfiring). */
export function heightsFit(room: GuidedRoom): boolean {
  return room.heightFt >= 7.5;
}

/** A room that comfortably takes a projector: enough depth for throw and a seat far enough back. */
export function projectorRoom(room: GuidedRoom): boolean {
  return room.lengthFt >= 14 && room.seatDistanceFt >= 10;
}

export function roomArea(room: GuidedRoom): number {
  return room.widthFt * room.lengthFt;
}

// ---------------------------------------------------------------------------
// Recommendations
// ---------------------------------------------------------------------------

/** TV or projector for "recommend": projectors once the budget and the room can carry one. */
export function recommendDisplay(budget: number, room: GuidedRoom, priorities: Priorities): "tv" | "projector" {
  if (priorities.gaming && !priorities.movies) return "tv";
  if (budget >= 6000 && projectorRoom(room)) return "projector";
  return "tv";
}

export function resolveDisplay(choice: DisplayChoice, budget: number, room: GuidedRoom, priorities: Priorities): "tv" | "projector" {
  return choice === "recommend" ? recommendDisplay(budget, room, priorities) : choice;
}

/** The ladder the recommender climbs down when a layout doesn't fit the budget. */
export const LAYOUT_LADDER = ["7.2.4", "7.1.4", "5.1.4", "5.1.2", "5.1", "3.1", SOUNDBAR] as const;

/**
 * Layout for a budget and room: a soundbar up to about $1,900 (or $2,500 when
 * tidy matters), then 5.1, Atmos with two heights, four heights (Dolby
 * prefers 5.1.4 to 7.1.2), rears and finally a second subwoofer.
 */
export function recommendLayout(budget: number, room: GuidedRoom, priorities: Priorities): string {
  let layout: string;
  if (budget < (priorities.tidy ? 2500 : 1900)) layout = SOUNDBAR;
  else if (budget < 3500) layout = "5.1";
  else if (budget < 5500) layout = "5.1.2";
  else if (budget < 9500) layout = "5.1.4";
  else if (budget < 17000) layout = "7.1.4";
  else layout = "7.2.4";
  return fitLayoutToRoom(layout, room);
}

/** Drop rears when the seats are against the back wall, heights under a low ceiling, a second sub in a small room. */
export function fitLayoutToRoom(layout: string, room: GuidedRoom): string {
  const p = parseLayout(layout);
  if (!p) return layout;
  let { bed, subs, heights } = p;
  if (bed >= 7 && !rearsFit(room)) bed = 5;
  if (heights > 0 && !heightsFit(room)) heights = 0;
  if (subs > 1 && roomArea(room) < 200) subs = 1;
  return heights > 0 ? `${bed}.${subs}.${heights}` : `${bed}.${subs}`;
}

/** Layouts to try for an answer set, best first. Explicit choices are tried first, then smaller ones. */
export function layoutCandidates(first: string): string[] {
  const at = (LAYOUT_LADDER as readonly string[]).indexOf(first);
  if (at !== -1) return LAYOUT_LADDER.slice(at);
  const size = layoutSize(first);
  return [first, ...LAYOUT_LADDER.filter((l) => layoutSize(l) < size)];
}

/** Speakers plus subs in a layout; the soundbar setup counts as 1. */
export function layoutSize(layout: string): number {
  const p = parseLayout(layout);
  return p ? p.bed + p.heights + p.subs : 1;
}
