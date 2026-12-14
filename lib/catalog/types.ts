/**
 * Catalog contract: categories, per-category spec schemas, product types,
 * build slots and their eligibility rules.
 *
 * This file is the single source of truth for `docs/catalog-spec.md` in code.
 * It is shared by the seed pipeline (scripts/seed.ts), the Convex backend
 * (convex/seed.ts, convex/builds.ts), the admin editor and the UI, so it must
 * stay free of Node, Next or Convex imports.
 */
import { z } from "zod";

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

// ---------------------------------------------------------------------------
// Field helpers
// ---------------------------------------------------------------------------

/** Non-negative finite number (counts, inches, watts...). */
const num = () => z.number().finite().nonnegative();
/** Positive finite number (sizes and ratings that can't be zero). */
const pos = () => z.number().finite().positive();
const int = () => z.number().int().nonnegative();
const nullableNum = () => num().nullable();
const nullablePos = () => pos().nullable();
const hdrList = () =>
  z.array(z.enum(HDR_FORMATS)).refine((list) => new Set(list).size === list.length, {
    message: "duplicate HDR formats",
  });

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
/** "5.1", "5.1.2", "7.2.4", "9.4.6", "2.0". */
export const CHANNEL_LAYOUT_RE = /^\d{1,2}\.\d(?:\.\d{1,2})?$/;

const httpUrl = () =>
  z
    .string()
    .url()
    .refine((u) => /^https?:\/\//i.test(u), { message: "must be http(s)" });

// ---------------------------------------------------------------------------
// Spec schemas (one per category, exactly docs/catalog-spec.md)
// ---------------------------------------------------------------------------

/**
 * The spec says "unknown values are null, never guessed", so every spec field
 * accepts null except the few a product can't be listed without (its
 * `required` keys: size, type, role...). Consumers must handle null.
 */
function specObject<S extends Record<string, z.ZodType>, R extends keyof S & string>(
  shape: S,
  required: readonly R[],
) {
  const out: Record<string, z.ZodType> = {};
  for (const [key, field] of Object.entries(shape)) {
    out[key] = (required as readonly string[]).includes(key) ? field : field.nullable();
  }
  return z.object(
    out as { [K in keyof S]: K extends R ? S[K] : z.ZodNullable<S[K]> },
  );
}

/** Keys that may never be null, per category. */
export const REQUIRED_SPEC_KEYS = {
  tv: ["sizeIn", "panel", "resolution"],
  projector: ["tech", "lightSource", "nativeResolution", "ust"],
  screen: ["diagonalIn", "aspect", "material", "type"],
  receiver: ["kind", "amplifiedChannels"],
  amplifier: ["channels", "wattsPerChannel8"],
  speaker: ["role", "soldAs"],
  subwoofer: ["driverIn", "driverCount", "enclosure"],
  soundbar: ["channels"],
  source: ["kind", "maxResolution"],
} as const;

/**
 * Spec keys the compatibility engine reads. They stay nullable (the spec
 * says unknown is null, and rows are being researched now), but a null here
 * is a gap the compat rules can only report as "unknown", so `sanityWarnings`
 * flags each one and the seed report lists them.
 */
export const COMPAT_SPEC_KEYS = {
  tv: ["refreshHz", "hdmiPorts", "hdmi21Ports", "earc", "hdr", "vrr"],
  projector: ["lumens", "throwRatioMin", "throwRatioMax", "hdmi21", "earc", "hdr"],
  screen: ["gain", "acousticallyTransparent", "ustCompatible"],
  receiver: ["processingChannels", "minImpedanceOhms", "subOutputs", "preOuts", "hdmi21Inputs", "earc", "atmos"],
  amplifier: [],
  speaker: ["impedanceOhms"],
  subwoofer: [],
  soundbar: ["atmos", "earc"],
  source: ["needsHdmi21", "maxRefreshHz", "hdr", "atmos"],
} as const satisfies Record<keyof typeof REQUIRED_SPEC_KEYS, readonly string[]>;

export const tvSpecsSchema = specObject(
  {
    sizeIn: pos(),
    panel: z.enum(TV_PANELS),
    resolution: z.enum(TV_RESOLUTIONS),
    refreshHz: pos(),
    hdmiPorts: int(),
    hdmi21Ports: int(),
    earc: z.boolean(),
    hdr: hdrList(),
    vrr: z.boolean(),
    peakBrightnessNits: nullablePos(),
    os: z.string().min(1).nullable(),
    widthIn: nullablePos(),
    heightIn: nullablePos(),
    weightLbs: nullablePos(),
  },
  REQUIRED_SPEC_KEYS.tv,
);

export const projectorSpecsSchema = specObject(
  {
    tech: z.enum(PROJECTOR_TECH),
    lightSource: z.enum(PROJECTOR_LIGHT),
    nativeResolution: z.enum(PROJECTOR_RESOLUTIONS),
    pixelShift4K: z.boolean(),
    lumens: pos(),
    throwRatioMin: pos(),
    throwRatioMax: pos(),
    ust: z.boolean(),
    lensShift: z.boolean(),
    maxImageIn: nullablePos(),
    hdmiPorts: int(),
    hdmi21: z.boolean(),
    earc: z.boolean(),
    hdr: hdrList(),
    inputLagMs: nullablePos(),
    refreshHz: pos(),
    noiseDb: nullablePos(),
    smart: z.boolean(),
    weightLbs: nullablePos(),
  },
  REQUIRED_SPEC_KEYS.projector,
);

export const screenSpecsSchema = specObject(
  {
    diagonalIn: pos(),
    aspect: z.enum(SCREEN_ASPECTS),
    gain: pos(),
    material: z.enum(SCREEN_MATERIALS),
    type: z.enum(SCREEN_TYPES),
    acousticallyTransparent: z.boolean(),
    ustCompatible: z.boolean(),
    widthIn: nullablePos(),
    heightIn: nullablePos(),
  },
  REQUIRED_SPEC_KEYS.screen,
);

export const receiverSpecsSchema = specObject(
  {
    kind: z.enum(RECEIVER_KINDS),
    amplifiedChannels: int(),
    processingChannels: int(),
    wattsPerChannel: nullablePos(),
    minImpedanceOhms: pos(),
    hdmiInputs: int(),
    hdmiOutputs: int(),
    hdmi21Inputs: int(),
    earc: z.boolean(),
    eightK: z.boolean(),
    atmos: z.boolean(),
    dtsx: z.boolean(),
    auro3d: z.boolean(),
    imaxEnhanced: z.boolean(),
    roomCorrection: z.string().min(1).nullable(),
    subOutputs: int(),
    preOuts: z.boolean(),
    zone2: z.boolean(),
    streaming: z.array(z.string().min(1)),
    widthIn: nullablePos(),
    heightIn: nullablePos(),
    depthIn: nullablePos(),
    weightLbs: nullablePos(),
  },
  REQUIRED_SPEC_KEYS.receiver,
);

export const amplifierSpecsSchema = specObject(
  {
    channels: z.number().int().positive(),
    wattsPerChannel8: pos(),
    wattsPerChannel4: nullablePos(),
    class: z.enum(AMP_CLASSES),
    inputs: z.enum(AMP_INPUTS),
    widthIn: nullablePos(),
    heightIn: nullablePos(),
    depthIn: nullablePos(),
    weightLbs: nullablePos(),
  },
  REQUIRED_SPEC_KEYS.amplifier,
);

export const speakerSpecsSchema = specObject(
  {
    role: z.enum(SPEAKER_ROLES),
    soldAs: z.enum(SOLD_AS),
    impedanceOhms: pos(),
    sensitivityDb: nullablePos(),
    freqLowHz: nullablePos(),
    freqHighHz: nullablePos(),
    powerMinW: nullableNum(),
    powerMaxW: nullablePos(),
    drivers: z.string().min(1),
    widthIn: nullablePos(),
    heightIn: nullablePos(),
    depthIn: nullablePos(),
    weightLbs: nullablePos(),
    finishes: z.array(z.string().min(1)),
    dolbyEnabled: z.boolean(),
  },
  REQUIRED_SPEC_KEYS.speaker,
);

export const subwooferSpecsSchema = specObject(
  {
    driverIn: pos(),
    driverCount: z.number().int().positive(),
    ampWattsRms: pos(),
    ampWattsPeak: nullablePos(),
    enclosure: z.enum(SUB_ENCLOSURES),
    freqLowHz: pos(),
    wireless: z.boolean(),
    appControl: z.boolean(),
    widthIn: nullablePos(),
    heightIn: nullablePos(),
    depthIn: nullablePos(),
    weightLbs: nullablePos(),
  },
  REQUIRED_SPEC_KEYS.subwoofer,
);

export const soundbarSpecsSchema = specObject(
  {
    channels: z.string().regex(CHANNEL_LAYOUT_RE, 'expected a layout like "5.1.2"'),
    atmos: z.boolean(),
    dtsx: z.boolean(),
    earc: z.boolean(),
    hdmiInputs: int(),
    subIncluded: z.boolean(),
    rearsIncluded: z.boolean(),
    expandable: z.boolean(),
    roomCorrection: z.boolean(),
    widthIn: nullablePos(),
  },
  REQUIRED_SPEC_KEYS.soundbar,
);

export const sourceSpecsSchema = specObject(
  {
    kind: z.enum(SOURCE_KINDS),
    maxResolution: z.enum(SOURCE_RESOLUTIONS),
    maxRefreshHz: pos(),
    needsHdmi21: z.boolean(),
    hdr: hdrList(),
    atmos: z.boolean(),
    dtsx: z.boolean(),
    ethernet: z.boolean(),
    os: z.string().min(1).nullable(),
    uhdBluray: z.boolean(),
    multiRegion: z.boolean(),
  },
  REQUIRED_SPEC_KEYS.source,
);

export const SPEC_SCHEMAS = {
  tv: tvSpecsSchema,
  projector: projectorSpecsSchema,
  screen: screenSpecsSchema,
  receiver: receiverSpecsSchema,
  amplifier: amplifierSpecsSchema,
  speaker: speakerSpecsSchema,
  subwoofer: subwooferSpecsSchema,
  soundbar: soundbarSpecsSchema,
  source: sourceSpecsSchema,
} as const satisfies Record<Category, z.ZodObject>;

export type TvSpecs = z.infer<typeof tvSpecsSchema>;
export type ProjectorSpecs = z.infer<typeof projectorSpecsSchema>;
export type ScreenSpecs = z.infer<typeof screenSpecsSchema>;
export type ReceiverSpecs = z.infer<typeof receiverSpecsSchema>;
export type AmplifierSpecs = z.infer<typeof amplifierSpecsSchema>;
export type SpeakerSpecs = z.infer<typeof speakerSpecsSchema>;
export type SubwooferSpecs = z.infer<typeof subwooferSpecsSchema>;
export type SoundbarSpecs = z.infer<typeof soundbarSpecsSchema>;
export type SourceSpecs = z.infer<typeof sourceSpecsSchema>;

export type SpecsByCategory = {
  [C in Category]: z.infer<(typeof SPEC_SCHEMAS)[C]>;
};

// ---------------------------------------------------------------------------
// Common product fields
// ---------------------------------------------------------------------------

export const priceSchema = z.object({
  retailer: z.string().min(1),
  price: pos(),
  url: httpUrl(),
});
export type RetailerPrice = z.infer<typeof priceSchema>;

const commonShape = {
  slug: z.string().regex(SLUG_RE, "slug must be lowercase kebab-case"),
  brand: z.string().min(1),
  model: z.string().min(1),
  name: z.string().min(1),
  family: z.string().regex(SLUG_RE, "family must be lowercase kebab-case").nullable(),
  releaseYear: z.number().int().min(1990).max(2030).nullable(),
  msrp: nullablePos(),
  prices: z.array(priceSchema),
  priceCheckedAt: z.string().regex(ISO_DATE_RE, "expected YYYY-MM-DD"),
  productUrl: httpUrl().nullable(),
  imageUrl: httpUrl().nullable(),
  summary: z.string().min(1),
  highlights: z.array(z.string().min(1)).max(8),
  tier: z.enum(TIERS),
};

function productVariant<C extends Category>(category: C) {
  return z.object({
    ...commonShape,
    category: z.literal(category),
    specs: SPEC_SCHEMAS[category] as (typeof SPEC_SCHEMAS)[C],
  });
}

export const tvProductSchema = productVariant("tv");
export const projectorProductSchema = productVariant("projector");
export const screenProductSchema = productVariant("screen");
export const receiverProductSchema = productVariant("receiver");
export const amplifierProductSchema = productVariant("amplifier");
export const speakerProductSchema = productVariant("speaker");
export const subwooferProductSchema = productVariant("subwoofer");
export const soundbarProductSchema = productVariant("soundbar");
export const sourceProductSchema = productVariant("source");

/** A catalog row as researchers write it in `data/catalog/<category>.json`. */
export const catalogProductSchema = z.discriminatedUnion("category", [
  tvProductSchema,
  projectorProductSchema,
  screenProductSchema,
  receiverProductSchema,
  amplifierProductSchema,
  speakerProductSchema,
  subwooferProductSchema,
  soundbarProductSchema,
  sourceProductSchema,
]);

export type CatalogProduct = z.infer<typeof catalogProductSchema>;
export type CatalogProductOf<C extends Category> = Extract<
  CatalogProduct,
  { category: C }
>;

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
