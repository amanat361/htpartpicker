/**
 * Turns a BuildContext into the structured view every rule reads, plus the
 * small helpers rules share (spec accessors, issue builder, formatting).
 */
import { builtInHeightLines, builtInHeights, neededSlotQty, parseLayout, type ParsedLayout } from "../catalog/layout";
import type { Slot } from "../catalog/types";
import type { BuildContext, BuildLine, GuideSlug, Issue, Product, Room, Severity } from "./types";

// ---------------------------------------------------------------------------
// Spec accessors (unknown is null, never guessed)
// ---------------------------------------------------------------------------

export function num(p: Product | undefined, key: string): number | null {
  const v = p?.specs[key];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

export function bool(p: Product | undefined, key: string): boolean | null {
  const v = p?.specs[key];
  return typeof v === "boolean" ? v : null;
}

export function str(p: Product | undefined, key: string): string | null {
  const v = p?.specs[key];
  return typeof v === "string" && v.length > 0 ? v : null;
}

export function list(p: Product | undefined, key: string): string[] | null {
  const v = p?.specs[key];
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : null;
}

// ---------------------------------------------------------------------------
// Build view
// ---------------------------------------------------------------------------

/** Layout value for a soundbar setup (mirrors convex/buildView.ts). Not a channel layout. */
export const SOUNDBAR_LAYOUT = "soundbar";

export const SPEAKER_SLOTS = ["front", "center", "surround", "rear", "height"] as const;
export type SpeakerSlot = (typeof SPEAKER_SLOTS)[number];

export type BuildView = {
  layoutStr: string;
  layout: ParsedLayout | null;
  /** The build is set up for a soundbar (layout "soundbar"); there is no channel layout. */
  soundbarLayout: boolean;
  /**
   * Speakers each slot needs for the layout; null when the layout is invalid. `height` leaves out
   * the channels covered by built-in up-firing drivers (`builtInHeights`).
   */
  need: Record<SpeakerSlot | "subwoofer", number> | null;
  /** Height channels built into the fronts, surrounds and rears, one per speaker. */
  builtInHeights: number;
  /** The products those are built into. */
  builtInHeightProducts: Product[];
  /** Bed + heights (built-in ones too), or the channels the speakers take when the layout is invalid. */
  channelsNeeded: number;
  lines: BuildLine[];
  room?: Room;
  display?: Product;
  tv?: Product;
  projector?: Product;
  screen?: Product;
  /** AVR or processor. */
  receiver?: Product;
  isProcessor: boolean;
  ampLine?: BuildLine;
  amps: BuildLine[];
  /** Total external amplifier channels (channels x qty). */
  ampChannels: number;
  soundbar?: Product;
  /** Soundbar does the audio: the soundbar layout, or a soundbar and no receiver. */
  soundbarMode: boolean;
  speakerLines: BuildLine[];
  speakerCount: number;
  subs: BuildLine[];
  subCount: number;
  sources: BuildLine[];
  sourceCount: number;
  /** Speakers in a slot (sum of qty). */
  qty(slot: Slot): number;
  /** First product in a slot. */
  first(slot: Slot): Product | undefined;
};

export function buildView(ctx: BuildContext): BuildView {
  const lines = ctx.lines.filter((l) => l.qty > 0);
  const soundbarLayout = ctx.layout === SOUNDBAR_LAYOUT;
  const layout = soundbarLayout ? null : parseLayout(ctx.layout);
  const need = layout ? neededSlotQty(layout, lines) : null;
  const builtIn = builtInHeights(lines);
  const inSlot = (slot: Slot) => lines.filter((l) => l.slot === slot);
  const qty = (slot: Slot) => inSlot(slot).reduce((s, l) => s + l.qty, 0);
  const first = (slot: Slot) => inSlot(slot)[0]?.product;

  const display = first("display");
  const receiver = lines.find((l) => l.product.category === "receiver")?.product;
  const soundbar = lines.find((l) => l.product.category === "soundbar")?.product;
  const amps = lines.filter((l) => l.product.category === "amplifier");
  const speakerLines = lines.filter(
    (l) => l.product.category === "speaker" && (SPEAKER_SLOTS as readonly string[]).includes(l.slot),
  );
  const speakerCount = speakerLines.reduce((s, l) => s + l.qty, 0);
  const subs = lines.filter((l) => l.product.category === "subwoofer");
  const sources = lines.filter((l) => l.product.category === "source");

  return {
    layoutStr: ctx.layout,
    layout,
    soundbarLayout,
    need,
    builtInHeights: builtIn,
    builtInHeightProducts: builtInHeightLines(lines).map((l) => l.product),
    channelsNeeded: layout ? layout.bed + layout.heights : soundbarLayout ? 0 : speakerCount + builtIn,
    lines,
    room: ctx.room,
    display,
    tv: display?.category === "tv" ? display : undefined,
    projector: display?.category === "projector" ? display : undefined,
    screen: lines.find((l) => l.product.category === "screen")?.product,
    receiver,
    isProcessor: str(receiver, "kind") === "Processor",
    ampLine: amps[0],
    amps,
    ampChannels: amps.reduce((s, l) => s + (num(l.product, "channels") ?? 0) * l.qty, 0),
    soundbar,
    soundbarMode: soundbarLayout || (soundbar !== undefined && receiver === undefined),
    speakerLines,
    speakerCount,
    subs,
    subCount: subs.reduce((s, l) => s + l.qty, 0),
    sources,
    sourceCount: sources.reduce((s, l) => s + l.qty, 0),
    qty,
    first,
  };
}

// ---------------------------------------------------------------------------
// Issue builder
// ---------------------------------------------------------------------------

export function issue(
  id: string,
  severity: Severity,
  title: string,
  detail: string,
  opts: { slots?: Slot[]; products?: (Product | undefined)[]; guide?: GuideSlug } = {},
): Issue {
  const productIds = unique((opts.products ?? []).filter((p): p is Product => p !== undefined).map((p) => p._id));
  const out: Issue = { id, severity, title, detail, slots: unique(opts.slots ?? []), productIds };
  if (opts.guide) out.guide = opts.guide;
  return out;
}

/** Slots a product occupies in the build. */
export function slotsOf(v: BuildView, ...products: (Product | undefined)[]): Slot[] {
  const ids = new Set(products.filter((p): p is Product => p !== undefined).map((p) => p._id));
  return unique(v.lines.filter((l) => ids.has(l.product._id)).map((l) => l.slot));
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

export function unique<T>(xs: T[]): T[] {
  return [...new Set(xs)];
}

/** 11.833 -> "11.8", 12 -> "12". */
export function fmt(n: number, digits = 1): string {
  return n.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${fmt(n, 0)} ${n === 1 ? one : many}`;
}

/** "A", "A and B", "A, B and C". */
export function joinNames(names: string[]): string {
  const u = unique(names);
  if (u.length <= 1) return u[0] ?? "";
  return `${u.slice(0, -1).join(", ")} and ${u[u.length - 1]}`;
}

export function names(products: (Product | undefined)[]): string {
  return joinNames(products.filter((p): p is Product => p !== undefined).map((p) => p.name));
}

/** Layout string with the same sub count: (7, 1, 4) -> "7.1.4", heights 0 -> "7.1". */
export function layoutString(bed: number, subs: number, heights: number): string {
  return heights > 0 ? `${bed}.${subs}.${heights}` : `${bed}.${subs}`;
}

/**
 * Up to two smaller layouts that fit `capacity` channels, best first:
 * the biggest that fits, then the best one with a different height count.
 */
export function suggestLayouts(current: ParsedLayout, capacity: number): string[] {
  const beds = [11, 9, 7, 5, 3, 2].filter((b) => b <= current.bed && (current.bed < 5 || b >= 5));
  const heights = [8, 6, 4, 2, 0].filter((h) => h <= current.heights);
  const fits: { bed: number; heights: number }[] = [];
  for (const b of beds) for (const h of heights) if (b + h <= capacity) fits.push({ bed: b, heights: h });
  // Most channels first; on a tie keep up to 4 heights (Dolby adds heights before wides), then more bed.
  fits.sort(
    (a, b) =>
      b.bed + b.heights - (a.bed + a.heights) || Math.min(b.heights, 4) - Math.min(a.heights, 4) || b.bed - a.bed,
  );
  const out: { bed: number; heights: number }[] = [];
  for (const f of fits) {
    if (out.length === 0 || (out.length === 1 && f.heights !== out[0]!.heights)) out.push(f);
    if (out.length === 2) break;
  }
  return out.map((f) => layoutString(f.bed, current.subs, f.heights));
}

/** "drop to 5.1.2 or 7.1" (empty when nothing smaller fits). */
export function dropTo(current: ParsedLayout, capacity: number): string {
  const s = suggestLayouts(current, capacity);
  return s.length === 0 ? "" : `drop to ${s.join(" or ")}`;
}
