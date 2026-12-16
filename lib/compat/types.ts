import type { Category, Slot } from "../catalog/types";

export type { Slot } from "../catalog/types";

/**
 * The product row the engine reads. Structural, so both the Convex
 * `Doc<"products">` and the lean product returned by `builds.get` fit.
 */
export type Product = {
  _id: string;
  category: Category;
  brand: string;
  name: string;
  model?: string;
  family?: string | null;
  msrp: number | null;
  bestPrice?: number | null;
  specs: Record<string, unknown>;
};

export type Room = {
  widthFt: number;
  lengthFt: number;
  heightFt: number;
  seatDistanceFt: number;
  rows?: number;
  seatsPerRow?: number;
};

export type BuildLine = { slot: Slot; qty: number; product: Product };

export type BuildContext = { layout: string; lines: BuildLine[]; room?: Room };

/**
 * - error: won't work as chosen (no channel to power a speaker, a slot mismatch).
 * - warning: works, but with a real, spec-backed limitation (4K60 instead of 4K120, a load
 *   the receiver isn't rated for). Makes a candidate "warning".
 * - note: advice or a preference (placement, timbre matching, a maker's suggested power,
 *   format fallbacks). Never changes a candidate's status. See docs/community-advice.md.
 * - ok: a check that passed, shown so people can see what was checked.
 * Unknown specs stay quiet rather than guessing.
 */
export type Severity = "error" | "warning" | "note" | "ok";

export const SEVERITY_ORDER: Record<Severity, number> = { error: 0, warning: 1, note: 2, ok: 3 };

export const GUIDE_SLUGS = [
  "speaker-impedance",
  "receiver-channels",
  "atmos-heights",
  "hdmi-21-and-earc",
  "projector-throw",
  "screen-size-and-distance",
  "subwoofer-placement",
  "external-amplifiers",
  "matching-speakers",
  "soundbar-vs-receiver",
  "dolby-vision",
  "room-acoustics-basics",
] as const;

export type GuideSlug = (typeof GUIDE_SLUGS)[number];

export type Issue = {
  /** Stable per rule and subject, e.g. "receiver-channels" or "impedance". */
  id: string;
  severity: Severity;
  /** Plain words, under ~50 characters. */
  title: string;
  /** One or two sentences naming the products and numbers. */
  detail: string;
  slots: Slot[];
  productIds: string[];
  guide?: GuideSlug;
};

export type CandidateStatus = "compatible" | "warning" | "incompatible";

export type BuildSummary = {
  /** Sum of priced lines; null when nothing is priced. */
  total: number | null;
  pricedLines: number;
  unpricedLines: number;
  /** Individual speakers (a pair counts 2), subwoofers excluded. */
  speakerCount: number;
  /** Channels the layout needs amplified and processed (bed + heights). */
  channelsNeeded: number;
  /** Speakers the receiver (plus usable amplifiers) can power; null without a receiver. */
  channelsAvailable: number | null;
  /** Approximate wall draw at loud movie levels, watts. An estimate: always label it as one in UI. */
  estimatedPowerW?: number;
};
