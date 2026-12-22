/**
 * Catalog contract: categories, enums, product types,
 * build slots and their eligibility rules.
 *
 * This file is the single source of truth for `docs/catalog-spec.md` in code.
 * It is shared by the seed pipeline (scripts/seed.ts), the Convex backend
 * (convex/seed.ts, convex/builds.ts), the admin editor and the UI, so it must
 * stay free of Node, Next or Convex imports.
 */
export type { TvSpecs, ProjectorSpecs, ScreenSpecs, ReceiverSpecs, AmplifierSpecs, SpeakerSpecs, SubwooferSpecs, SoundbarSpecs, SourceSpecs, SpecsByCategory, RetailerPrice, CatalogProduct, CatalogProductOf } from "./schemas";

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export const CATEGORY_KEYS = [
  "tv",
  "projector",
  "screen",
  "receiver",
  "amplifier",
  "speaker",
  "subwoofer",
  "soundbar",
  "source",
] as const;

export type Category = (typeof CATEGORY_KEYS)[number];

export function isCategory(value: unknown): value is Category {
  return (
    typeof value === "string" &&
    (CATEGORY_KEYS as readonly string[]).includes(value)
  );
}

export const TIERS = ["budget", "mid", "premium", "flagship"] as const;
export type Tier = (typeof TIERS)[number];

/** Retailers we expect; any other string is allowed ("other"). */
export const KNOWN_RETAILERS = [
  "Amazon",
  "Best Buy",
  "Crutchfield",
  "B&H",
  "Walmart",
  "Costco",
  "Manufacturer",
] as const;

// ---------------------------------------------------------------------------
// Shared enums
// ---------------------------------------------------------------------------

export const HDR_FORMATS = ["Dolby Vision", "HDR10", "HDR10+", "HLG"] as const;
export type HdrFormat = (typeof HDR_FORMATS)[number];

export const TV_PANELS = [
  "OLED",
  "QD-OLED",
  "Mini-LED",
  "LED",
  "QLED",
  "Micro RGB",
] as const;
export const TV_RESOLUTIONS = ["4K", "8K", "1080p"] as const;

export const PROJECTOR_TECH = ["DLP", "LCD", "LCoS", "3LCD"] as const;
export const PROJECTOR_LIGHT = ["Laser", "LED", "Lamp", "Hybrid"] as const;
export const PROJECTOR_RESOLUTIONS = ["4K", "1080p", "1440p"] as const;

export const SCREEN_ASPECTS = ["16:9", "2.35:1", "4:3"] as const;
export const SCREEN_MATERIALS = [
  "Matte White",
  "Grey",
  "ALR",
  "CLR/UST ALR",
  "Acoustically Transparent",
] as const;
export const SCREEN_TYPES = [
  "Fixed Frame",
  "Motorized",
  "Manual Pull-down",
  "Floor Rising",
  "Portable",
] as const;

export const RECEIVER_KINDS = ["AVR", "Processor"] as const;

export const AMP_CLASSES = ["AB", "D", "G", "H"] as const;
export const AMP_INPUTS = ["RCA", "XLR", "RCA+XLR"] as const;

export const SPEAKER_ROLES = [
  "tower",
  "bookshelf",
  "center",
  "surround",
  "height",
  "in-ceiling",
  "in-wall",
  "atmos-module",
  "satellite-pack",
] as const;
export type SpeakerRole = (typeof SPEAKER_ROLES)[number];

export const SOLD_AS = ["single", "pair"] as const;
export type SoldAs = (typeof SOLD_AS)[number];

export const SUB_ENCLOSURES = ["Sealed", "Ported", "Passive Radiator"] as const;

export const SOURCE_KINDS = ["Streamer", "Disc Player", "Console"] as const;
export const SOURCE_RESOLUTIONS = ["4K", "8K", "1080p"] as const;
/** Fields the backend derives on top of a catalog row. */
export type DerivedProductFields = {
  /** Lowest retailer price, else msrp, else null. */
  bestPrice: number | null;
  /** brand + model + name, lowercased, for the search index. */
  searchText: string;
};

/** Lowest current price across retailers, falling back to msrp. */
export function computeBestPrice(p: {
  prices: { price: number }[];
  msrp: number | null;
}): number | null {
  if (p.prices.length > 0) {
    return Math.min(...p.prices.map((x) => x.price));
  }
  return p.msrp ?? null;
}

export function computeSearchText(p: {
  brand: string;
  model: string;
  name: string;
  family?: string | null;
}): string {
  const parts = [p.brand, p.model, p.name];
  if (p.family) parts.push(p.family.replace(/-/g, " "));
  const text = parts.join(" ").replace(/\s+/g, " ").trim().toLowerCase();
  // Full-text search matches whole words, so "3800" would miss "avr-x3800h". Add the model's
  // pieces and its number runs as words of their own.
  const words = new Set(text.split(" "));
  const extra: string[] = [];
  for (const piece of p.model.toLowerCase().split(/[^a-z0-9]+/)) {
    for (const t of [piece, ...(piece.match(/\d{2,}/g) ?? [])]) {
      if (t && !words.has(t)) {
        words.add(t);
        extra.push(t);
      }
    }
  }
  return extra.length > 0 ? `${text} ${extra.join(" ")}` : text;
}

// ---------------------------------------------------------------------------
// Build slots
// ---------------------------------------------------------------------------

export const SLOT_KEYS = [
  "display",
  "screen",
  "receiver",
  "amplifier",
  "front",
  "center",
  "surround",
  "rear",
  "height",
  "subwoofer",
  "soundbar",
  "source",
] as const;

export type Slot = (typeof SLOT_KEYS)[number];

export function isSlot(value: unknown): value is Slot {
  return typeof value === "string" && (SLOT_KEYS as readonly string[]).includes(value);
}

export type SlotMeta = {
  key: Slot;
  /** Row label in the build list. */
  label: string;
  /** Categories whose products can go in this slot. */
  categories: readonly Category[];
  /** For speaker slots: which speaker roles are eligible. */
  speakerRoles?: readonly SpeakerRole[];
  /** More than one distinct product allowed (subwoofers, sources). */
  multi: boolean;
  /** Default quantity when a product is added (speakers: individual speakers). */
  defaultQty: number;
  /** Whether qty counts individual speakers (pair pricing applies). */
  qtyIsSpeakers: boolean;
  /** Maximum quantity per item. */
  maxQty: number;
};

export const SLOTS: Record<Slot, SlotMeta> = {
  display: {
    key: "display",
    label: "Display",
    categories: ["tv", "projector"],
    multi: false,
    defaultQty: 1,
    qtyIsSpeakers: false,
    maxQty: 1,
  },
  screen: {
    key: "screen",
    label: "Screen",
    categories: ["screen"],
    multi: false,
    defaultQty: 1,
    qtyIsSpeakers: false,
    maxQty: 1,
  },
  receiver: {
    key: "receiver",
    label: "Receiver",
    categories: ["receiver"],
    multi: false,
    defaultQty: 1,
    qtyIsSpeakers: false,
    maxQty: 1,
  },
  amplifier: {
    key: "amplifier",
    label: "Amplifier",
    categories: ["amplifier"],
    multi: false,
    defaultQty: 1,
    qtyIsSpeakers: false,
    maxQty: 4,
  },
  front: {
    key: "front",
    label: "Front L/R",
    categories: ["speaker"],
    speakerRoles: ["tower", "bookshelf"],
    multi: false,
    defaultQty: 2,
    qtyIsSpeakers: true,
    maxQty: 2,
  },
  center: {
    key: "center",
    label: "Center",
    categories: ["speaker"],
    speakerRoles: ["center", "bookshelf"],
    multi: false,
    defaultQty: 1,
    qtyIsSpeakers: true,
    maxQty: 3,
  },
  surround: {
    key: "surround",
    label: "Surrounds",
    categories: ["speaker"],
    speakerRoles: ["surround", "bookshelf", "in-wall", "satellite-pack", "in-ceiling"],
    multi: false,
    defaultQty: 2,
    qtyIsSpeakers: true,
    maxQty: 6,
  },
  rear: {
    key: "rear",
    label: "Rear surrounds",
    categories: ["speaker"],
    speakerRoles: ["surround", "bookshelf", "in-wall", "satellite-pack", "in-ceiling"],
    multi: false,
    defaultQty: 2,
    qtyIsSpeakers: true,
    maxQty: 4,
  },
  height: {
    key: "height",
    label: "Heights",
    categories: ["speaker"],
    speakerRoles: ["height", "in-ceiling", "atmos-module"],
    multi: false,
    defaultQty: 2,
    qtyIsSpeakers: true,
    maxQty: 6,
  },
  subwoofer: {
    key: "subwoofer",
    label: "Subwoofers",
    categories: ["subwoofer"],
    multi: true,
    defaultQty: 1,
    qtyIsSpeakers: false,
    maxQty: 8,
  },
  soundbar: {
    key: "soundbar",
    label: "Soundbar",
    categories: ["soundbar"],
    multi: false,
    defaultQty: 1,
    qtyIsSpeakers: false,
    maxQty: 1,
  },
  source: {
    key: "source",
    label: "Sources",
    categories: ["source"],
    multi: true,
    defaultQty: 1,
    qtyIsSpeakers: false,
    maxQty: 8,
  },
};

/** The slots, in build-list order. */
export const SLOT_LIST: readonly SlotMeta[] = SLOT_KEYS.map((k) => SLOTS[k]);

/**
 * Whether a product fits a slot. `speakerRole` is required for speakers
 * (pass `specs.role`).
 */
export function productFitsSlot(
  slot: Slot,
  product: { category: string; speakerRole?: string | null },
): boolean {
  const meta = SLOTS[slot];
  if (!(meta.categories as readonly string[]).includes(product.category)) {
    return false;
  }
  if (meta.speakerRoles) {
    return (
      typeof product.speakerRole === "string" &&
      (meta.speakerRoles as readonly string[]).includes(product.speakerRole)
    );
  }
  return true;
}

/** Slots a product could go in, in build-list order. */
export function slotsForProduct(product: {
  category: string;
  speakerRole?: string | null;
}): Slot[] {
  return SLOT_KEYS.filter((s) => productFitsSlot(s, product));
}

/**
 * How many sellable units to buy for `qty` speakers: a pair-priced product
 * covers two speakers per unit.
 */
export function unitsToBuy(soldAs: SoldAs | undefined, qty: number): number {
  return soldAs === "pair" ? Math.ceil(qty / 2) : qty;
}
