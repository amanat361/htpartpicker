/**
 * Validate catalog rows: normalize, parse with the strict schemas, run
 * cross-field sanity checks, and dedupe slugs across files. Pure (no Node
 * APIs) so the seed script, the admin editor and tests share it.
 */
import { normalizeRow, type NormalizeNote } from "./normalize";
import { COMPAT_SPEC_KEYS, SPEC_SCHEMAS, catalogProductSchema } from "./schemas";
import { isCategory, type CatalogProduct } from "./types";

export type RowIssue = { path: string; message: string };

export type RowReport = {
  index: number;
  slug: string | null;
  ok: boolean;
  errors: RowIssue[];
  warnings: RowIssue[];
  notes: NormalizeNote[];
};

export type FileReport = {
  file: string;
  /** Set when the file itself could not be used (bad JSON, not an array). */
  fatal: string | null;
  rows: RowReport[];
  valid: number;
  invalid: number;
};

export type PreparedCatalog = {
  products: CatalogProduct[];
  files: FileReport[];
  duplicates: { slug: string; keptFrom: string; droppedFrom: string }[];
  /** Problems in the photo overlays (lib/catalog/overlay.ts), set by scripts/catalog-files.ts. */
  photoWarnings?: string[];
};

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|avif)(\?|#|$)/i;

/** Cross-field checks the schema can't express. Warnings, not errors. */
export function sanityWarnings(p: CatalogProduct): RowIssue[] {
  const w: RowIssue[] = [];
  const warn = (path: string, message: string) => w.push({ path, message });

  if (p.prices.length === 0 && p.msrp === null) {
    warn("prices", "no prices and no msrp: the product has no price");
  }
  if (p.highlights.length < 2 || p.highlights.length > 4) {
    warn("highlights", `expected 2-4 highlights, got ${p.highlights.length}`);
  }
  if (p.imageUrl !== null && !IMAGE_EXT_RE.test(p.imageUrl)) {
    warn("imageUrl", "does not end in .jpg/.png/.webp; may not be a direct image");
  }
  if (p.imageUrl === null) warn("imageUrl", "missing image");
  const retailers = p.prices.map((x) => x.retailer.toLowerCase());
  if (new Set(retailers).size !== retailers.length) {
    warn("prices", "same retailer listed twice");
  }
  if (p.msrp !== null) {
    for (const [i, x] of p.prices.entries()) {
      if (x.price > p.msrp * 1.6) warn(`prices[${i}].price`, `${x.price} is far above msrp ${p.msrp}`);
      if (x.price < p.msrp * 0.25) warn(`prices[${i}].price`, `${x.price} is far below msrp ${p.msrp}`);
    }
  }

  const specs = p.specs as Record<string, unknown>;
  for (const key of COMPAT_SPEC_KEYS[p.category] as readonly string[]) {
    if (specs[key] === null) warn(`specs.${key}`, "null, but compatibility checks need it");
  }

  switch (p.category) {
    case "tv": {
      const s = p.specs;
      if (s.hdmi21Ports !== null && s.hdmiPorts !== null && s.hdmi21Ports > s.hdmiPorts) warn("specs.hdmi21Ports", "more HDMI 2.1 ports than HDMI ports");
      if (s.sizeIn < 24 || s.sizeIn > 120) warn("specs.sizeIn", `unusual size ${s.sizeIn}`);
      if (s.peakBrightnessNits !== null && s.peakBrightnessNits > 6000) {
        warn("specs.peakBrightnessNits", "implausibly bright");
      }
      if (s.vrr === true && s.hdmi21Ports === 0) warn("specs.vrr", "VRR without HDMI 2.1 ports");
      break;
    }
    case "projector": {
      const s = p.specs;
      if (s.throwRatioMax !== null && s.throwRatioMin !== null && s.throwRatioMax < s.throwRatioMin) warn("specs.throwRatioMax", "max throw ratio below min");
      if (s.ust && s.throwRatioMin !== null && s.throwRatioMin > 0.5) warn("specs.ust", `UST with throw ratio ${s.throwRatioMin}`);
      if (!s.ust && s.throwRatioMin !== null && s.throwRatioMin < 0.4) warn("specs.ust", `throw ratio ${s.throwRatioMin} but not marked UST`);
      if (s.lumens !== null && (s.lumens < 300 || s.lumens > 10000)) warn("specs.lumens", `unusual lumens ${s.lumens}`);
      break;
    }
    case "screen": {
      const s = p.specs;
      if (s.material === "Acoustically Transparent" && !s.acousticallyTransparent) {
        warn("specs.acousticallyTransparent", "AT material but flag is false");
      }
      if (s.diagonalIn < 60 || s.diagonalIn > 250) warn("specs.diagonalIn", `unusual diagonal ${s.diagonalIn}`);
      if (s.gain !== null && s.gain > 3) warn("specs.gain", `unusual gain ${s.gain}`);
      break;
    }
    case "receiver": {
      const s = p.specs;
      if (s.kind === "Processor" && s.amplifiedChannels !== 0) {
        warn("specs.amplifiedChannels", "processor with amplified channels");
      }
      if (s.kind === "AVR" && s.amplifiedChannels === 0) warn("specs.amplifiedChannels", "AVR with 0 channels");
      if (s.processingChannels !== null && s.processingChannels < s.amplifiedChannels) {
        warn("specs.processingChannels", "processes fewer channels than it amplifies");
      }
      if (s.hdmi21Inputs !== null && s.hdmiInputs !== null && s.hdmi21Inputs > s.hdmiInputs) warn("specs.hdmi21Inputs", "more HDMI 2.1 inputs than HDMI inputs");
      if (s.kind === "AVR" && s.wattsPerChannel === null) warn("specs.wattsPerChannel", "AVR without a power rating");
      break;
    }
    case "amplifier": {
      const s = p.specs;
      if (s.wattsPerChannel4 !== null && s.wattsPerChannel4 < s.wattsPerChannel8) {
        warn("specs.wattsPerChannel4", "4 ohm power below 8 ohm power");
      }
      break;
    }
    case "speaker": {
      const s = p.specs;
      if (s.freqLowHz !== null && s.freqHighHz !== null && s.freqLowHz >= s.freqHighHz) {
        warn("specs.freqLowHz", "low frequency above high frequency");
      }
      if (s.freqHighHz !== null && s.freqHighHz < 1000) warn("specs.freqHighHz", "kHz written as Hz?");
      if (s.powerMinW !== null && s.powerMaxW !== null && s.powerMinW > s.powerMaxW) {
        warn("specs.powerMinW", "min power above max power");
      }
      if (s.sensitivityDb !== null && (s.sensitivityDb < 75 || s.sensitivityDb > 105)) {
        warn("specs.sensitivityDb", `unusual sensitivity ${s.sensitivityDb}`);
      }
      if (s.impedanceOhms !== null && ![2, 3, 4, 6, 8, 16].includes(s.impedanceOhms)) warn("specs.impedanceOhms", `unusual impedance ${s.impedanceOhms}`);
      if (s.role === "satellite-pack" && s.soldAs === "single") warn("specs.soldAs", "satellite pack sold as single?");
      break;
    }
    case "subwoofer": {
      const s = p.specs;
      if (s.ampWattsPeak !== null && s.ampWattsRms !== null && s.ampWattsPeak < s.ampWattsRms) warn("specs.ampWattsPeak", "peak below RMS");
      if (s.freqLowHz !== null && (s.freqLowHz < 8 || s.freqLowHz > 60)) warn("specs.freqLowHz", `unusual low extension ${s.freqLowHz}`);
      break;
    }
    case "soundbar":
      break;
    case "source": {
      const s = p.specs;
      if (s.needsHdmi21 && s.maxRefreshHz !== null && s.maxRefreshHz < 120) warn("specs.needsHdmi21", "needs HDMI 2.1 but max refresh < 120");
      if (s.uhdBluray && s.kind === "Streamer") warn("specs.uhdBluray", "streamer that plays UHD discs?");
      break;
    }
  }
  return w;
}

/** Spec keys present in the raw row that the schema doesn't know. */
function unknownKeyWarnings(raw: unknown): RowIssue[] {
  if (raw === null || typeof raw !== "object") return [];
  const row = raw as Record<string, unknown>;
  const known = new Set([
    "slug", "category", "brand", "model", "name", "family", "releaseYear", "msrp",
    "prices", "priceCheckedAt", "productUrl", "imageUrl", "summary", "highlights",
    "tier", "specs", "finishes",
  ]);
  const out: RowIssue[] = [];
  for (const k of Object.keys(row)) {
    if (!known.has(k)) out.push({ path: k, message: "unknown field (dropped)" });
  }
  if (isCategory(row.category) && row.specs && typeof row.specs === "object") {
    const shape = SPEC_SCHEMAS[row.category].shape as Record<string, unknown>;
    for (const k of Object.keys(row.specs as object)) {
      if (!(k in shape)) out.push({ path: `specs.${k}`, message: "unknown spec field (dropped)" });
    }
  }
  return out;
}

/** Validate a single raw row (after normalizing it). */
export function validateRow(
  raw: unknown,
  index: number,
  expectedCategory?: string,
): { report: RowReport; product: CatalogProduct | null } {
  const { row, notes } = normalizeRow(raw, expectedCategory);
  const slug =
    row && typeof row === "object" && typeof (row as { slug?: unknown }).slug === "string"
      ? (row as { slug: string }).slug
      : null;
  const warnings = unknownKeyWarnings(row);
  const parsed = catalogProductSchema.safeParse(row);
  if (!parsed.success) {
    return {
      report: {
        index,
        slug,
        ok: false,
        errors: parsed.error.issues.map((i) => ({
          path: i.path.map(String).join(".") || "(row)",
          message: i.message,
        })),
        warnings,
        notes,
      },
      product: null,
    };
  }
  const product = parsed.data;
  if (expectedCategory !== undefined && product.category !== expectedCategory) {
    warnings.push({
      path: "category",
      message: `row is "${product.category}" but lives in ${expectedCategory}.json`,
    });
  }
  warnings.push(...sanityWarnings(product));
  return {
    report: { index, slug, ok: true, errors: [], warnings, notes },
    product,
  };
}

/**
 * Validate every file and dedupe slugs across the whole catalog (first one
 * wins; later duplicates are reported and dropped).
 *
 * `expectedCategory` is the file's base name when it is a category key.
 */
export function prepareCatalog(
  files: { file: string; content: string; expectedCategory?: string }[],
): PreparedCatalog {
  const products: CatalogProduct[] = [];
  const reports: FileReport[] = [];
  const duplicates: PreparedCatalog["duplicates"] = [];
  const seen = new Map<string, string>();

  for (const { file, content, expectedCategory } of files) {
    let data: unknown;
    try {
      data = JSON.parse(content);
    } catch (e) {
      reports.push({
        file,
        fatal: `invalid JSON: ${e instanceof Error ? e.message : String(e)}`,
        rows: [],
        valid: 0,
        invalid: 0,
      });
      continue;
    }
    if (!Array.isArray(data)) {
      reports.push({ file, fatal: "top level is not an array", rows: [], valid: 0, invalid: 0 });
      continue;
    }
    const rows: RowReport[] = [];
    let valid = 0;
    let invalid = 0;
    data.forEach((raw, index) => {
      const { report, product } = validateRow(raw, index, expectedCategory);
      if (product) {
        const prev = seen.get(product.slug);
        if (prev !== undefined) {
          report.ok = false;
          report.errors.push({ path: "slug", message: `duplicate slug (first seen in ${prev})` });
          duplicates.push({ slug: product.slug, keptFrom: prev, droppedFrom: file });
        } else {
          seen.set(product.slug, file);
          products.push(product);
        }
      }
      if (report.ok) valid++;
      else invalid++;
      rows.push(report);
    });
    reports.push({ file, fatal: null, rows, valid, invalid });
  }

  // Family sanity: members of one family share brand and category.
  const families = new Map<string, CatalogProduct[]>();
  for (const p of products) {
    if (p.family === null) continue;
    const list = families.get(p.family) ?? [];
    list.push(p);
    families.set(p.family, list);
  }
  for (const [family, members] of families) {
    const brands = new Set(members.map((m) => m.brand));
    const cats = new Set(members.map((m) => m.category));
    if (brands.size > 1 || cats.size > 1) {
      for (const r of reports) {
        for (const row of r.rows) {
          if (row.slug !== null && members.some((m) => m.slug === row.slug)) {
            row.warnings.push({ path: "family", message: `family "${family}" mixes brands or categories` });
          }
        }
      }
    }
  }

  return { products, files: reports, duplicates };
}

/** Plain-text report, one block per file. */
export function formatReport(prepared: PreparedCatalog, opts: { verbose?: boolean } = {}): string {
  const lines: string[] = [];
  let totalValid = 0;
  let totalInvalid = 0;
  for (const f of prepared.files) {
    if (f.fatal) {
      lines.push(`${f.file}: FATAL ${f.fatal}`);
      continue;
    }
    totalValid += f.valid;
    totalInvalid += f.invalid;
    const warnCount = f.rows.reduce((n, r) => n + r.warnings.length, 0);
    const noteCount = f.rows.reduce((n, r) => n + r.notes.length, 0);
    lines.push(
      `${f.file}: ${f.valid} valid, ${f.invalid} invalid, ${warnCount} warnings, ${noteCount} auto-fixes`,
    );
    for (const r of f.rows) {
      const label = `  [${r.index}] ${r.slug ?? "(no slug)"}`;
      if (!r.ok) {
        lines.push(`${label} INVALID`);
        for (const e of r.errors) lines.push(`      error  ${e.path}: ${e.message}`);
      }
      if (opts.verbose || !r.ok) {
        if (r.ok && (r.warnings.length > 0 || r.notes.length > 0)) lines.push(label);
        for (const w of r.warnings) lines.push(`      warn   ${w.path}: ${w.message}`);
        for (const n of r.notes) {
          lines.push(`      fixed  ${n.path}: ${JSON.stringify(n.from)} -> ${JSON.stringify(n.to)}`);
        }
      }
    }
  }
  const photo = prepared.photoWarnings ?? [];
  if (photo.length > 0) {
    lines.push(`Photo overlays: ${photo.length} ${photo.length === 1 ? "warning" : "warnings"}`);
    for (const w of photo) lines.push(`  warn   ${w}`);
  }
  lines.push("");
  lines.push(
    `Total: ${totalValid} valid, ${totalInvalid} invalid, ${prepared.products.length} unique products, ${prepared.duplicates.length} duplicate slugs dropped`,
  );
  return lines.join("\n");
}
