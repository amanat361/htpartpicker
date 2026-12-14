/**
 * Speaker layouts ("5.1.2" = 5 bed channels, 1 subwoofer, 2 heights) and the
 * slot quantities they imply.
 */
import type { Slot } from "./types";

export const LAYOUT_RE = /^(\d{1,2})\.(\d)(?:\.(\d{1,2}))?$/;

/** Layouts offered in the selector, smallest to largest. */
export const LAYOUTS = [
  "2.1",
  "3.1",
  "5.1",
  "5.1.2",
  "5.1.4",
  "5.2.2",
  "5.2.4",
  "7.1",
  "7.1.2",
  "7.1.4",
  "7.2.2",
  "7.2.4",
  "9.2.4",
  "9.2.6",
  "9.4.6",
] as const;

export const DEFAULT_LAYOUT = "5.1.2";

export type ParsedLayout = {
  /** Ear-level channels (front + center + surrounds + rears). */
  bed: number;
  subs: number;
  heights: number;
};

export function parseLayout(layout: string): ParsedLayout | null {
  const m = LAYOUT_RE.exec(layout.trim());
  if (!m) return null;
  const bed = Number(m[1]);
  const subs = Number(m[2]);
  const heights = m[3] === undefined ? 0 : Number(m[3]);
  if (bed < 2 || bed > 11 || subs > 4 || heights > 8 || heights % 2 !== 0) {
    return null;
  }
  return { bed, subs, heights };
}

export function isValidLayout(layout: string): boolean {
  return parseLayout(layout) !== null;
}

/** Total channels a receiver/processor must process for the layout. */
export function processingChannelsFor(layout: ParsedLayout): number {
  return layout.bed + layout.heights;
}

/**
 * Speaker count each speaker slot needs for a layout (0 = slot unused).
 * Bed mapping: 2 = L/R, 3 = +C, 4 = L/R + surrounds (no center), 5 = +C,
 * 7 = + rears, 9 = + front wides (counted on surrounds here), 11 likewise.
 */
export function speakerSlotQty(layout: ParsedLayout): Record<
  Extract<Slot, "front" | "center" | "surround" | "rear" | "height" | "subwoofer">,
  number
> {
  const { bed, subs, heights } = layout;
  const hasCenter = bed % 2 === 1;
  const sides = bed - (hasCenter ? 1 : 0) - 2; // beyond front L/R
  const surround = sides >= 2 ? 2 + Math.max(0, sides - 4) : 0;
  const rear = sides >= 4 ? 2 : 0;
  return {
    front: 2,
    center: hasCenter ? 1 : 0,
    surround,
    rear,
    height: heights,
    subwoofer: subs,
  };
}
