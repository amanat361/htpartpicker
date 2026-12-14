/**
 * Guided builder contract: what the wizard asks, what the recommender returns.
 * Pure types, shared by lib/guided, components/guided and convex/guided.ts.
 */
import type { Slot } from "../catalog/types";
import type { Issue, Product } from "../compat/types";

export type DisplayChoice = "tv" | "projector" | "recommend";

/** A channel layout ("5.1.2"), the soundbar setup ("soundbar"), or "recommend". */
export type LayoutChoice = string;

export type Priorities = {
  /** Bigger picture, more bass. */
  movies: boolean;
  /** Needs a 4K120 path: HDMI 2.1 on the display and the receiver. */
  gaming: boolean;
  /** Towers up front. */
  music: boolean;
  /** Soundbar, or in-ceiling speakers where they fit. */
  tidy: boolean;
};

/** The room as the build stores it (convex/schema.ts `vRoom`, without displayWall). */
export type GuidedRoom = {
  widthFt: number;
  lengthFt: number;
  heightFt: number;
  seatDistanceFt: number;
  rows: number;
  seatsPerRow: number;
};

export type GuidedAnswers = {
  /** Total to spend, USD. Gear the visitor owns is free. */
  budget: number;
  room: GuidedRoom;
  display: DisplayChoice;
  layout: LayoutChoice;
  priorities: Priorities;
  /** Product ids of gear to keep at $0. */
  owned: { displayId: string | null; receiverId: string | null };
};

/**
 * A catalog row the recommender reads: the compat engine's Product plus the
 * optional fields the lean Convex row carries.
 */
export type GuidedProduct = Product & {
  slug?: string;
  /** Retailer prices behind bestPrice; 0 means the price is MSRP only. */
  priceCount?: number;
  hidden?: boolean;
};

export type PlanKey = "value" | "balanced" | "stretch";

export type PlanLine<P extends GuidedProduct = GuidedProduct> = {
  slot: Slot;
  /** Speakers: individual speakers. Others: units. */
  qty: number;
  product: P;
  /** What this line adds to the total (0 when owned). */
  cost: number;
  owned: boolean;
  /** Short reasons, most important first ("Dirac Live room correction"). */
  why: string[];
};

export type PlanOption<P extends GuidedProduct = GuidedProduct> = {
  key: PlanKey;
  label: string;
  /** Share of the budget this option aims at (0.8, 1, 1.15). */
  share: number;
  /** budget x share, USD. */
  target: number;
  /** Sum of line costs, USD. */
  total: number;
  /** Channel layout or "soundbar". */
  layout: string;
  displayKind: "tv" | "projector";
  lines: PlanLine<P>[];
  /** Warnings and notes from the compat engine (never errors). */
  issues: Issue[];
  /** Plain-language notes about choices the recommender made for the visitor. */
  notes: string[];
};

export type GuidedResult<P extends GuidedProduct = GuidedProduct> = {
  /** Best value, Balanced, Stretch; empty when nothing in the catalog fits. */
  options: PlanOption<P>[];
  /** The cheapest error-free build for these answers, when it is above a target. */
  floor: number | null;
};
