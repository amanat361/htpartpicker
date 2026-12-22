/**
 * Zod schemas for catalog rows (docs/catalog-spec.md in code). Kept apart from ./types so pages that
 * only need categories and slots don't ship a validator: import this from scripts, Convex and admin.
 */
import { z } from "zod";
import {
  type Category,
  TIERS,
  HDR_FORMATS,
  TV_PANELS,
  TV_RESOLUTIONS,
  PROJECTOR_TECH,
  PROJECTOR_LIGHT,
  PROJECTOR_RESOLUTIONS,
  SCREEN_ASPECTS,
  SCREEN_MATERIALS,
  SCREEN_TYPES,
  RECEIVER_KINDS,
  AMP_CLASSES,
  AMP_INPUTS,
  SPEAKER_ROLES,
  SOLD_AS,
  SUB_ENCLOSURES,
  SOURCE_KINDS,
  SOURCE_RESOLUTIONS,
} from "./types";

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

export const httpUrl = () =>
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

/** A cabinet finish the product was sold in (lib/catalog/finish.ts resolves one to a photo). */
export const finishSchema = z.object({
  name: z.string().min(1).max(60),
  hex: z.string().regex(/^#[0-9a-f]{6}$/, "expected a colour like #1a1a1b").optional(),
  imageUrl: httpUrl().optional(),
});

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
  /** Most common first. */
  finishes: z
    .array(finishSchema)
    .max(24)
    .refine((list) => new Set(list.map((f) => f.name.toLowerCase())).size === list.length, { message: "duplicate finishes" })
    .optional(),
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
