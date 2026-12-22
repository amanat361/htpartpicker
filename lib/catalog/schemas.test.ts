import { describe, expect, test } from "bun:test";
import { parseLayout, speakerSlotQty } from "./layout";
import { normalizeRow } from "./normalize";
import { COMPAT_SPEC_KEYS, SPEC_SCHEMAS, catalogProductSchema } from "./schemas";
import { computeBestPrice, computeSearchText, productFitsSlot, slotsForProduct, unitsToBuy } from "./types";
import { prepareCatalog, validateRow } from "./validate";

const tv = {
  slug: "lg-c5-oled-65",
  category: "tv",
  brand: "LG",
  model: "OLED65C5PUA",
  name: 'LG C5 OLED 65"',
  family: "lg-c5-oled",
  releaseYear: 2025,
  msrp: 2699.99,
  prices: [
    { retailer: "Best Buy", price: 1999.99, url: "https://www.bestbuy.com/site/lg-c5" },
    { retailer: "Amazon", price: 1896.99, url: "https://www.amazon.com/dp/B0EXAMPLE" },
  ],
  priceCheckedAt: "2026-12-14",
  productUrl: "https://www.lg.com/us/tvs/lg-oled65c5pua",
  imageUrl: "https://www.lg.com/content/dam/lg-c5.jpg",
  summary: "The default OLED pick: excellent contrast and four HDMI 2.1 ports.",
  highlights: ["4 HDMI 2.1 inputs", "144 Hz", "Dolby Vision"],
  tier: "premium",
  specs: {
    sizeIn: 65,
    panel: "OLED",
    resolution: "4K",
    refreshHz: 144,
    hdmiPorts: 4,
    hdmi21Ports: 4,
    earc: true,
    hdr: ["Dolby Vision", "HDR10", "HLG"],
    vrr: true,
    peakBrightnessNits: 1000,
    os: "webOS",
    widthIn: 57.0,
    heightIn: 32.7,
    weightLbs: 41.4,
  },
};

const speaker = {
  slug: "klipsch-rp-600m-ii",
  category: "speaker",
  brand: "Klipsch",
  model: "RP-600M II",
  name: "Klipsch RP-600M II",
  family: null,
  releaseYear: 2023,
  msrp: 699,
  prices: [{ retailer: "Crutchfield", price: 599, url: "https://www.crutchfield.com/p_RP600M2" }],
  priceCheckedAt: "2026-12-14",
  productUrl: null,
  imageUrl: null,
  summary: "A lively bookshelf speaker that's easy to drive.",
  highlights: ["96 dB sensitivity", "6.5 inch Cerametallic woofer"],
  tier: "mid",
  specs: {
    role: "bookshelf",
    soldAs: "pair",
    impedanceOhms: 8,
    sensitivityDb: 96,
    freqLowHz: 45,
    freqHighHz: 25000,
    powerMinW: null,
    powerMaxW: 100,
    drivers: '6.5" woofer, 1" titanium tweeter',
    widthIn: 8.2,
    heightIn: 15.7,
    depthIn: 11.9,
    weightLbs: 16.8,
    finishes: ["Ebony", "Walnut"],
    dolbyEnabled: false,
  },
};

describe("catalog schemas", () => {
  test("accepts a well-formed TV and speaker", () => {
    expect(catalogProductSchema.safeParse(tv).success).toBe(true);
    expect(catalogProductSchema.safeParse(speaker).success).toBe(true);
  });

  test("rejects a wrong enum and a missing required spec", () => {
    const bad = { ...tv, specs: { ...tv.specs, panel: "Plasma" } };
    expect(catalogProductSchema.safeParse(bad).success).toBe(false);
    const noSize = Object.fromEntries(Object.entries(tv.specs).filter(([k]) => k !== "sizeIn"));
    expect(catalogProductSchema.safeParse({ ...tv, specs: noSize }).success).toBe(false);
  });

  test("unknown spec values may be null, but required ones may not", () => {
    const unknownBrightness = { ...tv, specs: { ...tv.specs, peakBrightnessNits: null, earc: null } };
    expect(catalogProductSchema.safeParse(unknownBrightness).success).toBe(true);
    const nullRole = { ...speaker, specs: { ...speaker.specs, role: null } };
    expect(catalogProductSchema.safeParse(nullRole).success).toBe(false);
  });

  test("rejects specs of another category", () => {
    expect(catalogProductSchema.safeParse({ ...tv, category: "speaker" }).success).toBe(false);
  });

  test("rejects bad slugs and dates", () => {
    expect(catalogProductSchema.safeParse({ ...tv, slug: "LG C5" }).success).toBe(false);
    expect(catalogProductSchema.safeParse({ ...tv, priceCheckedAt: "Dec 14" }).success).toBe(false);
  });
});

describe("normalize", () => {
  test("fixes unit strings, enum spelling and yes/no", () => {
    const messy = {
      ...tv,
      msrp: "$2,699.99",
      tier: "High-end",
      specs: { ...tv.specs, panel: "oled", refreshHz: "144 Hz", earc: "yes", hdr: "Dolby Vision, HDR10+" },
    };
    const { report, product } = validateRow(messy, 0, "tv");
    expect(report.errors).toEqual([]);
    expect(product?.msrp).toBe(2699.99);
    expect(product?.tier).toBe("premium");
    if (product?.category !== "tv") throw new Error("expected tv");
    expect(product.specs.panel).toBe("OLED");
    expect(product.specs.refreshHz).toBe(144);
    expect(product.specs.earc).toBe(true);
    expect(product.specs.hdr).toEqual(["Dolby Vision", "HDR10+"]);
    expect(report.notes.length).toBeGreaterThan(0);
  });

  test("maps speaker role synonyms and fills missing nullable fields", () => {
    const { row, notes } = normalizeRow(
      { ...speaker, specs: { ...speaker.specs, role: "Floorstanding", sensitivityDb: undefined } },
      "speaker",
    );
    const specs = (row as { specs: Record<string, unknown> }).specs;
    expect(specs.role).toBe("tower");
    expect(specs.sensitivityDb).toBeNull();
    expect(notes.some((n) => n.path === "specs.role")).toBe(true);
  });
});

describe("prepareCatalog", () => {
  test("dedupes slugs across files and reports bad JSON", () => {
    const prepared = prepareCatalog([
      { file: "tv.json", content: JSON.stringify([tv]), expectedCategory: "tv" },
      { file: "more.json", content: JSON.stringify([tv, speaker]) },
      { file: "broken.json", content: "[{" },
    ]);
    expect(prepared.products.map((p) => p.slug)).toEqual(["lg-c5-oled-65", "klipsch-rp-600m-ii"]);
    expect(prepared.duplicates).toHaveLength(1);
    expect(prepared.files[2].fatal).toContain("invalid JSON");
  });
});

describe("derived fields and slots", () => {
  test("bestPrice prefers the lowest retailer price, then msrp", () => {
    expect(computeBestPrice({ prices: tv.prices, msrp: tv.msrp })).toBe(1896.99);
    expect(computeBestPrice({ prices: [], msrp: 500 })).toBe(500);
    expect(computeBestPrice({ prices: [], msrp: null })).toBeNull();
  });

  test("searchText", () => {
    expect(computeSearchText(tv)).toBe('lg oled65c5pua lg c5 oled 65" lg c5 oled 65');
    expect(computeSearchText({ brand: "Denon", model: "AVR-X3800H", name: "Denon AVR-X3800H" })).toBe(
      "denon avr-x3800h denon avr-x3800h avr x3800h 3800",
    );
  });

  test("slot eligibility follows speaker role", () => {
    expect(slotsForProduct({ category: "speaker", speakerRole: "bookshelf" })).toEqual([
      "front",
      "center",
      "surround",
      "rear",
    ]);
    expect(productFitsSlot("height", { category: "speaker", speakerRole: "tower" })).toBe(false);
    expect(productFitsSlot("display", { category: "projector" })).toBe(true);
  });

  test("pair pricing and layout quantities", () => {
    expect(unitsToBuy("pair", 2)).toBe(1);
    expect(unitsToBuy("pair", 3)).toBe(2);
    expect(unitsToBuy("single", 2)).toBe(2);
    const l = parseLayout("7.2.4");
    expect(l).toEqual({ bed: 7, subs: 2, heights: 4 });
    expect(speakerSlotQty(l!)).toEqual({ front: 2, center: 1, surround: 2, rear: 2, height: 4, subwoofer: 2 });
    expect(parseLayout("5.1.3")).toBeNull();
  });
});

describe("COMPAT_SPEC_KEYS", () => {
  test("every key is a spec field of its category", () => {
    for (const [category, keys] of Object.entries(COMPAT_SPEC_KEYS)) {
      const shape = SPEC_SCHEMAS[category as keyof typeof SPEC_SCHEMAS].shape as Record<string, unknown>;
      for (const key of keys) expect(Object.keys(shape)).toContain(key);
    }
  });
});
