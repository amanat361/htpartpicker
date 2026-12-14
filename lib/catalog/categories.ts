/**
 * Category metadata plus the browse-table columns and filter facets for each
 * category. The `/products/[category]` tables and filter sidebars render
 * straight from these definitions, so every label and unit here is UI copy.
 *
 * Field keys are paths into a product row: top-level fields ("brand",
 * "bestPrice", "releaseYear", "tier") or spec fields ("specs.sizeIn").
 */
import {
  AMP_CLASSES,
  AMP_INPUTS,
  HDR_FORMATS,
  PROJECTOR_LIGHT,
  PROJECTOR_RESOLUTIONS,
  PROJECTOR_TECH,
  RECEIVER_KINDS,
  SCREEN_ASPECTS,
  SCREEN_MATERIALS,
  SCREEN_TYPES,
  SOLD_AS,
  SOURCE_KINDS,
  SOURCE_RESOLUTIONS,
  SPEAKER_ROLES,
  SUB_ENCLOSURES,
  TIERS,
  TV_PANELS,
  TV_RESOLUTIONS,
  type Category,
} from "./types";

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

/** lucide-react icon component names (import by name from "lucide-react"). */
export type CategoryIcon =
  | "Tv"
  | "Projector"
  | "RectangleHorizontal"
  | "Radio"
  | "Zap"
  | "Speaker"
  | "Disc3"
  | "AudioLines"
  | "MonitorPlay";

export type CategoryMeta = {
  key: Category;
  /** Singular, sentence case: "AV receiver". */
  label: string;
  /** Plural for headings and nav: "AV receivers". */
  plural: string;
  /** URL segment under /products/. */
  slug: string;
  icon: CategoryIcon;
  /** One line for the category index and empty states. */
  description: string;
};

export const CATEGORIES: readonly CategoryMeta[] = [
  {
    key: "tv",
    label: "TV",
    plural: "TVs",
    slug: "tvs",
    icon: "Tv",
    description: "OLED, Mini-LED and LED TVs, one row per screen size.",
  },
  {
    key: "projector",
    label: "Projector",
    plural: "Projectors",
    slug: "projectors",
    icon: "Projector",
    description: "Long-throw, short-throw and ultra short throw projectors.",
  },
  {
    key: "screen",
    label: "Projector screen",
    plural: "Projector screens",
    slug: "screens",
    icon: "RectangleHorizontal",
    description: "Fixed, motorized and ALR screens matched to your projector.",
  },
  {
    key: "receiver",
    label: "AV receiver",
    plural: "AV receivers",
    slug: "receivers",
    icon: "Radio",
    description: "Receivers and processors that decode, switch and power your system.",
  },
  {
    key: "amplifier",
    label: "Power amplifier",
    plural: "Power amplifiers",
    slug: "amplifiers",
    icon: "Zap",
    description: "Multichannel amps that add power or channels to a receiver.",
  },
  {
    key: "speaker",
    label: "Speaker",
    plural: "Speakers",
    slug: "speakers",
    icon: "Speaker",
    description: "Towers, bookshelves, centers, surrounds and height speakers.",
  },
  {
    key: "subwoofer",
    label: "Subwoofer",
    plural: "Subwoofers",
    slug: "subwoofers",
    icon: "Disc3",
    description: "Powered subwoofers, sealed and ported.",
  },
  {
    key: "soundbar",
    label: "Soundbar",
    plural: "Soundbars",
    slug: "soundbars",
    icon: "AudioLines",
    description: "All-in-one sound for rooms without a receiver.",
  },
  {
    key: "source",
    label: "Source",
    plural: "Sources",
    slug: "sources",
    icon: "MonitorPlay",
    description: "Streamers, 4K Blu-ray players and game consoles.",
  },
];

export const CATEGORY_BY_KEY: Record<Category, CategoryMeta> = Object.fromEntries(
  CATEGORIES.map((c) => [c.key, c]),
) as Record<Category, CategoryMeta>;

export function categoryBySlug(slug: string): CategoryMeta | undefined {
  return CATEGORIES.find((c) => c.slug === slug);
}

// ---------------------------------------------------------------------------
// Columns
// ---------------------------------------------------------------------------

export type ValueFormat =
  /** Whole number with thousands separators: 3,200 */
  | "int"
  /** Number with `decimals` places: 0.9, 1.27 */
  | "decimal"
  /** USD, no cents: $1,299 */
  | "price"
  /** Plain text */
  | "text"
  /** Model numbers and other alignment-sensitive strings (Geist Mono) */
  | "mono"
  /** Yes / No (render a check or a dash) */
  | "bool"
  /** Array of strings, comma separated */
  | "list"
  /** Throw ratio range: "1.13-1.47:1" (reads throwRatioMin + throwRatioMax) */
  | "throw"
  /** Projector resolution, "4K (pixel shift)" when the chip isn't native 4K (reads pixelShift4K) */
  | "projectorRes"
  /** Frequency range: "35 Hz-25 kHz" (reads freqLowHz + freqHighHz) */
  | "freqRange"
  /** Power range: "15-120 W" (reads powerMinW + powerMaxW) */
  | "powerRange";

export type Column = {
  /** Stable id, also the sort key unless `sortKey` says otherwise. */
  id: string;
  /** Field path; for composite formats, the primary field. */
  key: string;
  /** Sentence-case header. */
  label: string;
  /** Unit shown small and muted after the value ("W", "in", "Hz"). */
  unit?: string;
  format: ValueFormat;
  decimals?: number;
  align: "left" | "right";
  /** Field path to sort by (defaults to `key`); null = not sortable. */
  sortKey?: string | null;
  /** Shown on the stacked phone layout. Keep to 2-3 per category. */
  mobile?: boolean;
  /** Short tooltip/help text for jargon. */
  hint?: string;
};

/** Leading and trailing columns every category shares. */
export const NAME_COLUMN: Column = {
  id: "name",
  key: "name",
  label: "Name",
  format: "text",
  align: "left",
  mobile: true,
};

export const PRICE_COLUMN: Column = {
  id: "price",
  key: "bestPrice",
  label: "Price",
  format: "price",
  align: "right",
  mobile: true,
  hint: "Lowest price we saw across retailers, or MSRP when none.",
};

export const YEAR_COLUMN: Column = {
  id: "year",
  key: "releaseYear",
  label: "Year",
  format: "int",
  align: "right",
};

/** Category-specific columns, between Name and Price. */
export const COLUMNS: Record<Category, readonly Column[]> = {
  tv: [
    { id: "size", key: "specs.sizeIn", label: "Size", unit: "in", format: "int", align: "right", mobile: true },
    { id: "panel", key: "specs.panel", label: "Panel", format: "text", align: "left", mobile: true },
    { id: "refresh", key: "specs.refreshHz", label: "Refresh", unit: "Hz", format: "int", align: "right" },
    { id: "hdmi21", key: "specs.hdmi21Ports", label: "HDMI 2.1", format: "int", align: "right", hint: "Ports that carry 4K120 and VRR." },
    { id: "res", key: "specs.resolution", label: "Resolution", format: "text", align: "left" },
    { id: "brightness", key: "specs.peakBrightnessNits", label: "Peak brightness", unit: "nits", format: "int", align: "right", hint: "Approximate, 10% window, from reviews." },
    { id: "hdr", key: "specs.hdr", label: "HDR", format: "list", align: "left", sortKey: null },
  ],
  projector: [
    { id: "res", key: "specs.nativeResolution", label: "Resolution", format: "projectorRes", align: "left", mobile: true, hint: "Pixel shift puts a 4K image on screen from a lower-resolution chip." },
    { id: "lumens", key: "specs.lumens", label: "Brightness", unit: "lm", format: "int", align: "right", mobile: true },
    { id: "throw", key: "specs.throwRatioMin", label: "Throw", format: "throw", align: "right", hint: "Throw ratio: distance to screen divided by image width." },
    { id: "light", key: "specs.lightSource", label: "Light source", format: "text", align: "left" },
    { id: "tech", key: "specs.tech", label: "Tech", format: "text", align: "left" },
    { id: "ust", key: "specs.ust", label: "UST", format: "bool", align: "left", hint: "Ultra short throw: sits right below the screen." },
    { id: "lag", key: "specs.inputLagMs", label: "Input lag", unit: "ms", format: "int", align: "right" },
  ],
  screen: [
    { id: "diag", key: "specs.diagonalIn", label: "Diagonal", unit: "in", format: "int", align: "right", mobile: true },
    { id: "type", key: "specs.type", label: "Type", format: "text", align: "left" },
    { id: "material", key: "specs.material", label: "Material", format: "text", align: "left", mobile: true },
    { id: "gain", key: "specs.gain", label: "Gain", format: "decimal", decimals: 1, align: "right" },
    { id: "aspect", key: "specs.aspect", label: "Aspect", format: "mono", align: "left" },
    { id: "at", key: "specs.acousticallyTransparent", label: "Acoustically transparent", format: "bool", align: "left" },
    { id: "ust", key: "specs.ustCompatible", label: "UST ready", format: "bool", align: "left" },
  ],
  receiver: [
    { id: "channels", key: "specs.amplifiedChannels", label: "Amp channels", format: "int", align: "right", mobile: true },
    { id: "processing", key: "specs.processingChannels", label: "Processing", format: "int", align: "right", hint: "Channels it can decode; 11 covers 7.x.4." },
    { id: "watts", key: "specs.wattsPerChannel", label: "Power", unit: "W", format: "int", align: "right", mobile: true, hint: "Per channel, 8 ohms, 2 channels driven." },
    { id: "hdmi21", key: "specs.hdmi21Inputs", label: "HDMI 2.1 in", format: "int", align: "right" },
    { id: "rc", key: "specs.roomCorrection", label: "Room correction", format: "text", align: "left" },
    { id: "subs", key: "specs.subOutputs", label: "Sub outs", format: "int", align: "right" },
    { id: "preouts", key: "specs.preOuts", label: "Pre-outs", format: "bool", align: "left" },
  ],
  amplifier: [
    { id: "channels", key: "specs.channels", label: "Channels", format: "int", align: "right", mobile: true },
    { id: "w8", key: "specs.wattsPerChannel8", label: "Power at 8 ohms", unit: "W", format: "int", align: "right", mobile: true },
    { id: "w4", key: "specs.wattsPerChannel4", label: "Power at 4 ohms", unit: "W", format: "int", align: "right" },
    { id: "class", key: "specs.class", label: "Class", format: "text", align: "left" },
    { id: "inputs", key: "specs.inputs", label: "Inputs", format: "text", align: "left" },
    { id: "weight", key: "specs.weightLbs", label: "Weight", unit: "lb", format: "int", align: "right" },
  ],
  speaker: [
    { id: "role", key: "specs.role", label: "Type", format: "text", align: "left", mobile: true },
    { id: "sens", key: "specs.sensitivityDb", label: "Sensitivity", unit: "dB", format: "decimal", decimals: 1, align: "right", hint: "Loudness at 2.83 V / 1 m. Higher needs less power." },
    { id: "imp", key: "specs.impedanceOhms", label: "Impedance", unit: "Ω", format: "int", align: "right" },
    { id: "freq", key: "specs.freqLowHz", label: "Frequency response", format: "freqRange", align: "right", mobile: true },
    { id: "power", key: "specs.powerMaxW", label: "Recommended power", format: "powerRange", align: "right" },
    // The price cell already says "per pair" or "each", so this one can drop off first.
    { id: "soldAs", key: "specs.soldAs", label: "Sold as", format: "text", align: "left" },
    { id: "drivers", key: "specs.drivers", label: "Drivers", format: "text", align: "left", sortKey: null },
  ],
  subwoofer: [
    { id: "driver", key: "specs.driverIn", label: "Driver", unit: "in", format: "int", align: "right", mobile: true },
    { id: "count", key: "specs.driverCount", label: "Drivers", format: "int", align: "right" },
    { id: "rms", key: "specs.ampWattsRms", label: "Amp power", unit: "W RMS", format: "int", align: "right", mobile: true },
    { id: "low", key: "specs.freqLowHz", label: "Low extension", unit: "Hz", format: "int", align: "right", hint: "Lowest rated frequency. Lower is deeper." },
    { id: "enclosure", key: "specs.enclosure", label: "Enclosure", format: "text", align: "left" },
    { id: "weight", key: "specs.weightLbs", label: "Weight", unit: "lb", format: "int", align: "right" },
  ],
  soundbar: [
    { id: "channels", key: "specs.channels", label: "Channels", format: "text", align: "left", mobile: true, sortKey: null },
    { id: "atmos", key: "specs.atmos", label: "Atmos", format: "bool", align: "left", mobile: true },
    { id: "sub", key: "specs.subIncluded", label: "Sub included", format: "bool", align: "left" },
    { id: "rears", key: "specs.rearsIncluded", label: "Rears included", format: "bool", align: "left" },
    { id: "hdmi", key: "specs.hdmiInputs", label: "HDMI in", format: "int", align: "right" },
    { id: "width", key: "specs.widthIn", label: "Width", unit: "in", format: "decimal", decimals: 1, align: "right" },
  ],
  source: [
    { id: "kind", key: "specs.kind", label: "Type", format: "text", align: "left", mobile: true },
    { id: "res", key: "specs.maxResolution", label: "Max resolution", format: "text", align: "left" },
    { id: "refresh", key: "specs.maxRefreshHz", label: "Max refresh", unit: "Hz", format: "int", align: "right" },
    { id: "hdr", key: "specs.hdr", label: "HDR", format: "list", align: "left", sortKey: null },
    { id: "atmos", key: "specs.atmos", label: "Atmos", format: "bool", align: "left" },
    { id: "uhd", key: "specs.uhdBluray", label: "4K Blu-ray", format: "bool", align: "left", mobile: true },
  ],
};

/** Full column list for a category: Name, specs..., Price. */
export function columnsFor(category: Category): Column[] {
  return [NAME_COLUMN, ...COLUMNS[category], PRICE_COLUMN];
}

// ---------------------------------------------------------------------------
// Facets
// ---------------------------------------------------------------------------

type FacetBase = {
  id: string;
  /** Field path (see top of file). */
  key: string;
  label: string;
  hint?: string;
};

export type RangeFacet = FacetBase & {
  kind: "range";
  unit?: string;
  step: number;
  /** Format for the handle labels. */
  format: "int" | "decimal" | "price";
  decimals?: number;
};

/** "Fixed Frame" -> "Fixed frame"; acronyms ("ALR", "CLR/UST") keep their caps. */
export function sentenceCase(value: string): string {
  return value
    .split(" ")
    .map((w, i) => (i === 0 || /^[A-Z0-9/+-]+$/.test(w) ? w : w.toLowerCase()))
    .join(" ");
}

export function sentenceLabels(options: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const o of options) out[o] = sentenceCase(o);
  return out;
}

export type EnumFacet = FacetBase & {
  kind: "enum";
  /**
   * Fixed options in display order. Omit to derive options from the data
   * (brands, room correction, OS), sorted by count.
   */
  options?: readonly string[];
  /** Display labels for options whose raw value is not UI copy. */
  optionLabels?: Readonly<Record<string, string>>;
  /** The field is an array (HDR formats, streaming): match rows containing any selected option. */
  arrayField?: boolean;
};

export type BooleanFacet = FacetBase & {
  kind: "boolean";
  /** Checkbox label: "Has eARC". Filtering keeps rows where the field is true. */
  checkboxLabel: string;
};

export type Facet = RangeFacet | EnumFacet | BooleanFacet;

const TIER_LABELS = {
  budget: "Budget",
  mid: "Mid-range",
  premium: "Premium",
  flagship: "Flagship",
} as const;

/** Facets every category starts with. */
export const COMMON_FACETS: readonly Facet[] = [
  { id: "price", kind: "range", key: "bestPrice", label: "Price", step: 50, format: "price" },
  { id: "brand", kind: "enum", key: "brand", label: "Brand" },
  { id: "tier", kind: "enum", key: "tier", label: "Tier", options: TIERS, optionLabels: TIER_LABELS },
];

const SPEAKER_ROLE_LABELS: Record<(typeof SPEAKER_ROLES)[number], string> = {
  tower: "Tower",
  bookshelf: "Bookshelf",
  center: "Center",
  surround: "Surround",
  height: "Height",
  "in-ceiling": "In-ceiling",
  "in-wall": "In-wall",
  "atmos-module": "Atmos module",
  "satellite-pack": "Satellite pack",
};

export const SPEAKER_ROLE_LABEL = SPEAKER_ROLE_LABELS;

export const FACETS: Record<Category, readonly Facet[]> = {
  tv: [
    { id: "size", kind: "range", key: "specs.sizeIn", label: "Screen size", unit: "in", step: 1, format: "int" },
    { id: "panel", kind: "enum", key: "specs.panel", label: "Panel", options: TV_PANELS },
    { id: "res", kind: "enum", key: "specs.resolution", label: "Resolution", options: TV_RESOLUTIONS },
    { id: "refresh", kind: "range", key: "specs.refreshHz", label: "Refresh rate", unit: "Hz", step: 10, format: "int" },
    { id: "hdmi21", kind: "range", key: "specs.hdmi21Ports", label: "HDMI 2.1 ports", step: 1, format: "int" },
    { id: "brightness", kind: "range", key: "specs.peakBrightnessNits", label: "Peak brightness", unit: "nits", step: 100, format: "int" },
    { id: "hdr", kind: "enum", key: "specs.hdr", label: "HDR formats", options: HDR_FORMATS, arrayField: true },
    { id: "earc", kind: "boolean", key: "specs.earc", label: "eARC", checkboxLabel: "Has eARC" },
    { id: "vrr", kind: "boolean", key: "specs.vrr", label: "VRR", checkboxLabel: "Supports VRR" },
    { id: "os", kind: "enum", key: "specs.os", label: "Smart platform" },
  ],
  projector: [
    { id: "res", kind: "enum", key: "specs.nativeResolution", label: "Native resolution", options: PROJECTOR_RESOLUTIONS },
    { id: "lumens", kind: "range", key: "specs.lumens", label: "Brightness", unit: "lm", step: 100, format: "int" },
    { id: "light", kind: "enum", key: "specs.lightSource", label: "Light source", options: PROJECTOR_LIGHT },
    { id: "tech", kind: "enum", key: "specs.tech", label: "Display tech", options: PROJECTOR_TECH },
    { id: "throw", kind: "range", key: "specs.throwRatioMin", label: "Throw ratio", step: 0.05, format: "decimal", decimals: 2, hint: "Shortest throw the lens can reach." },
    { id: "ust", kind: "boolean", key: "specs.ust", label: "Ultra short throw", checkboxLabel: "Ultra short throw" },
    { id: "lensShift", kind: "boolean", key: "specs.lensShift", label: "Lens shift", checkboxLabel: "Has lens shift" },
    { id: "pixelShift", kind: "boolean", key: "specs.pixelShift4K", label: "4K pixel shift", checkboxLabel: "4K via pixel shift" },
    { id: "hdmi21", kind: "boolean", key: "specs.hdmi21", label: "HDMI 2.1", checkboxLabel: "Has HDMI 2.1" },
    { id: "lag", kind: "range", key: "specs.inputLagMs", label: "Input lag", unit: "ms", step: 1, format: "int" },
    { id: "hdr", kind: "enum", key: "specs.hdr", label: "HDR formats", options: HDR_FORMATS, arrayField: true },
  ],
  screen: [
    { id: "diag", kind: "range", key: "specs.diagonalIn", label: "Diagonal", unit: "in", step: 5, format: "int" },
    { id: "aspect", kind: "enum", key: "specs.aspect", label: "Aspect ratio", options: SCREEN_ASPECTS },
    { id: "material", kind: "enum", key: "specs.material", label: "Material", options: SCREEN_MATERIALS, optionLabels: sentenceLabels(SCREEN_MATERIALS) },
    { id: "type", kind: "enum", key: "specs.type", label: "Type", options: SCREEN_TYPES, optionLabels: sentenceLabels(SCREEN_TYPES) },
    { id: "gain", kind: "range", key: "specs.gain", label: "Gain", step: 0.1, format: "decimal", decimals: 1 },
    { id: "at", kind: "boolean", key: "specs.acousticallyTransparent", label: "Acoustically transparent", checkboxLabel: "Speakers can go behind it" },
    { id: "ust", kind: "boolean", key: "specs.ustCompatible", label: "UST compatible", checkboxLabel: "Works with UST projectors" },
  ],
  receiver: [
    { id: "kind", kind: "enum", key: "specs.kind", label: "Type", options: RECEIVER_KINDS, optionLabels: { AVR: "Receiver", Processor: "Processor (no amps)" } },
    { id: "channels", kind: "range", key: "specs.amplifiedChannels", label: "Amplified channels", step: 1, format: "int" },
    { id: "processing", kind: "range", key: "specs.processingChannels", label: "Processing channels", step: 1, format: "int" },
    { id: "watts", kind: "range", key: "specs.wattsPerChannel", label: "Power per channel", unit: "W", step: 5, format: "int" },
    { id: "hdmi21", kind: "range", key: "specs.hdmi21Inputs", label: "HDMI 2.1 inputs", step: 1, format: "int" },
    { id: "rc", kind: "enum", key: "specs.roomCorrection", label: "Room correction" },
    { id: "minImp", kind: "range", key: "specs.minImpedanceOhms", label: "Lowest rated impedance", unit: "Ω", step: 1, format: "int" },
    { id: "preouts", kind: "boolean", key: "specs.preOuts", label: "Pre-outs", checkboxLabel: "Has full pre-outs" },
    { id: "atmos", kind: "boolean", key: "specs.atmos", label: "Dolby Atmos", checkboxLabel: "Dolby Atmos" },
    { id: "dtsx", kind: "boolean", key: "specs.dtsx", label: "DTS:X", checkboxLabel: "DTS:X" },
    { id: "eightK", kind: "boolean", key: "specs.eightK", label: "8K", checkboxLabel: "8K passthrough" },
    { id: "zone2", kind: "boolean", key: "specs.zone2", label: "Zone 2", checkboxLabel: "Has Zone 2" },
    { id: "streaming", kind: "enum", key: "specs.streaming", label: "Streaming", arrayField: true },
  ],
  amplifier: [
    { id: "channels", kind: "range", key: "specs.channels", label: "Channels", step: 1, format: "int" },
    { id: "w8", kind: "range", key: "specs.wattsPerChannel8", label: "Power at 8 ohms", unit: "W", step: 10, format: "int" },
    { id: "class", kind: "enum", key: "specs.class", label: "Amplifier class", options: AMP_CLASSES, optionLabels: { AB: "Class AB", D: "Class D", G: "Class G", H: "Class H" } },
    { id: "inputs", kind: "enum", key: "specs.inputs", label: "Inputs", options: AMP_INPUTS },
  ],
  speaker: [
    { id: "role", kind: "enum", key: "specs.role", label: "Type", options: SPEAKER_ROLES, optionLabels: SPEAKER_ROLE_LABELS },
    { id: "soldAs", kind: "enum", key: "specs.soldAs", label: "Sold as", options: SOLD_AS, optionLabels: { single: "Single", pair: "Pair" } },
    { id: "sens", kind: "range", key: "specs.sensitivityDb", label: "Sensitivity", unit: "dB", step: 0.5, format: "decimal", decimals: 1 },
    { id: "imp", kind: "range", key: "specs.impedanceOhms", label: "Impedance", unit: "Ω", step: 1, format: "int" },
    { id: "low", kind: "range", key: "specs.freqLowHz", label: "Low extension", unit: "Hz", step: 5, format: "int" },
    { id: "height", kind: "range", key: "specs.heightIn", label: "Height", unit: "in", step: 1, format: "int" },
    { id: "dolby", kind: "boolean", key: "specs.dolbyEnabled", label: "Upfiring", checkboxLabel: "Has upfiring Atmos module" },
  ],
  subwoofer: [
    { id: "driver", kind: "range", key: "specs.driverIn", label: "Driver size", unit: "in", step: 1, format: "int" },
    { id: "rms", kind: "range", key: "specs.ampWattsRms", label: "Amp power", unit: "W", step: 50, format: "int" },
    { id: "low", kind: "range", key: "specs.freqLowHz", label: "Low extension", unit: "Hz", step: 1, format: "int" },
    { id: "enclosure", kind: "enum", key: "specs.enclosure", label: "Enclosure", options: SUB_ENCLOSURES, optionLabels: sentenceLabels(SUB_ENCLOSURES) },
    { id: "wireless", kind: "boolean", key: "specs.wireless", label: "Wireless", checkboxLabel: "Wireless ready" },
    { id: "app", kind: "boolean", key: "specs.appControl", label: "App control", checkboxLabel: "App control" },
  ],
  soundbar: [
    { id: "atmos", kind: "boolean", key: "specs.atmos", label: "Dolby Atmos", checkboxLabel: "Dolby Atmos" },
    { id: "sub", kind: "boolean", key: "specs.subIncluded", label: "Subwoofer", checkboxLabel: "Subwoofer included" },
    { id: "rears", kind: "boolean", key: "specs.rearsIncluded", label: "Rear speakers", checkboxLabel: "Rears included" },
    { id: "expandable", kind: "boolean", key: "specs.expandable", label: "Expandable", checkboxLabel: "Can add sub or rears later" },
    { id: "earc", kind: "boolean", key: "specs.earc", label: "eARC", checkboxLabel: "Has eARC" },
    { id: "width", kind: "range", key: "specs.widthIn", label: "Width", unit: "in", step: 1, format: "int" },
  ],
  source: [
    { id: "kind", kind: "enum", key: "specs.kind", label: "Type", options: SOURCE_KINDS, optionLabels: sentenceLabels(SOURCE_KINDS) },
    { id: "res", kind: "enum", key: "specs.maxResolution", label: "Max resolution", options: SOURCE_RESOLUTIONS },
    { id: "hdr", kind: "enum", key: "specs.hdr", label: "HDR formats", options: HDR_FORMATS, arrayField: true },
    { id: "needs21", kind: "boolean", key: "specs.needsHdmi21", label: "4K120 output", checkboxLabel: "Outputs 4K120 or VRR" },
    { id: "atmos", kind: "boolean", key: "specs.atmos", label: "Dolby Atmos", checkboxLabel: "Dolby Atmos" },
    { id: "uhd", kind: "boolean", key: "specs.uhdBluray", label: "4K Blu-ray", checkboxLabel: "Plays 4K Blu-ray" },
    { id: "ethernet", kind: "boolean", key: "specs.ethernet", label: "Ethernet", checkboxLabel: "Has Ethernet" },
  ],
};

/** Full facet list for a category: price, brand, tier, then category facets. */
export function facetsFor(category: Category): Facet[] {
  return [...COMMON_FACETS, ...FACETS[category]];
}

/** Default sort for each browse table. */
export const DEFAULT_SORT: Record<Category, { key: string; dir: "asc" | "desc" }> = {
  tv: { key: "bestPrice", dir: "asc" },
  projector: { key: "bestPrice", dir: "asc" },
  screen: { key: "bestPrice", dir: "asc" },
  receiver: { key: "bestPrice", dir: "asc" },
  amplifier: { key: "bestPrice", dir: "asc" },
  speaker: { key: "bestPrice", dir: "asc" },
  subwoofer: { key: "bestPrice", dir: "asc" },
  soundbar: { key: "bestPrice", dir: "asc" },
  source: { key: "bestPrice", dir: "asc" },
};

// ---------------------------------------------------------------------------
// Field access
// ---------------------------------------------------------------------------

/** Read a field path ("brand", "specs.sizeIn") from a product row. */
export function getField(row: unknown, path: string): unknown {
  let cur: unknown = row;
  for (const part of path.split(".")) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}
