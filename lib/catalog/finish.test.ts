import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadCatalog } from "../../scripts/catalog-files";
import { finishChoices, resolveFinish } from "./finish";
import { applyOverlay, parseOverlays } from "./overlay";

const q350 = {
  imageUrl: "https://x.test/walnut.jpg",
  finishes: [
    { name: "Satin Black", hex: "#1a1a1b", imageUrl: "https://x.test/black.jpg" },
    { name: "Walnut", hex: "#6d4a33", imageUrl: "https://x.test/walnut.jpg" },
    { name: "Satin White" },
  ],
};

describe("resolveFinish", () => {
  test("nothing chosen, or a finish that is gone: the first one", () => {
    const first = { name: "Satin Black", hex: "#1a1a1b", imageUrl: "https://x.test/black.jpg" };
    expect(resolveFinish(q350)).toEqual(first);
    expect(resolveFinish(q350, "Rosewood")).toEqual(first);
  });
  test("ignores case; no photo keeps the main one", () => {
    expect(resolveFinish(q350, "walnut").imageUrl).toBe("https://x.test/walnut.jpg");
    expect(resolveFinish(q350, "Satin White")).toEqual({ name: "Satin White", hex: null, imageUrl: q350.imageUrl });
  });
  test("a product without finishes shows its main photo", () => {
    expect(resolveFinish({ imageUrl: "a" }, "Walnut")).toEqual({ name: null, hex: null, imageUrl: "a" });
    expect(resolveFinish({})).toEqual({ name: null, hex: null, imageUrl: null });
  });
  test("one finish is not a choice", () => {
    expect(finishChoices({ finishes: q350.finishes.slice(0, 1) })).toEqual([]);
    expect(finishChoices(q350)).toHaveLength(3);
  });
});

describe("photo overlays", () => {
  test("bad values are skipped with a warning, good ones kept", () => {
    const { overlays, warnings } = parseOverlays([
      { file: "bad.json", content: "{" },
      { file: "list.json", content: "[]" },
      {
        file: "a.json",
        content: JSON.stringify({
          p: {
            imageUrl: "nope",
            finishes: [{ name: "Black", hex: "#ABC", imageUrl: null }, { name: "black" }, { hex: "#000000" }, { name: "Oak", hex: "brown" }],
            dims: { widthIn: 8, heightIn: -1, depthIn: null },
            sources: ["https://x.test"],
          },
        }),
      },
    ]);
    expect(overlays.get("p")).toEqual({ finishes: [{ name: "Black", hex: "#aabbcc" }, { name: "Oak" }], dims: { widthIn: 8 } });
    expect(warnings).toHaveLength(7);
  });

  test("the main photo: the overlay's, else the first finish's, else the row's", () => {
    const row = { slug: "s", category: "speaker", imageUrl: "old", specs: {} };
    const [black, , white] = q350.finishes;
    expect(applyOverlay(row, { imageUrl: "new", finishes: [black!] }).imageUrl).toBe("new");
    expect(applyOverlay(row, { finishes: [black!] }).imageUrl).toBe(black!.imageUrl);
    expect(applyOverlay(row, { finishes: [white!, black!] }).imageUrl).toBe("old");
    expect(applyOverlay({ ...row, imageUrl: null }, { finishes: [white!, black!] }).imageUrl).toBe(black!.imageUrl);
  });

  test("dims and specs.finishes fill only what is missing and in the schema", () => {
    const overlay = { imageUrl: "https://x.test/new.jpg", finishes: q350.finishes, dims: { widthIn: 8, heightIn: 14 } };
    const row = { slug: "s", category: "speaker", imageUrl: "https://x.test/old.jpg", specs: { widthIn: 9, heightIn: null, finishes: null } };
    expect(applyOverlay(row, overlay)).toMatchObject({
      imageUrl: "https://x.test/new.jpg",
      finishes: q350.finishes,
      specs: { widthIn: 9, heightIn: 14, finishes: ["Satin Black", "Walnut", "Satin White"] },
    });
    expect(applyOverlay({ ...row, specs: { finishes: ["Cherry"] } }, overlay)).toMatchObject({ specs: { finishes: ["Cherry"] } });
    const source = applyOverlay({ slug: "r", category: "source", specs: {} }, { dims: { widthIn: 8 }, finishes: [{ name: "Black" }] });
    expect(source.specs).toEqual({});
    expect(row.specs.heightIn).toBeNull(); // the input is not changed
  });
});

describe("loadCatalog", () => {
  let dir: string;
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), "photos-"));
    await Bun.write(join(dir, "lane.json"), JSON.stringify({ "kef-q350": q350, "no-such-product": { imageUrl: "https://x.test/a.jpg" } }));
  });
  afterAll(() => rm(dir, { recursive: true, force: true }));

  test("merges a photos folder and warns about unknown slugs", async () => {
    const { products, photoWarnings } = await loadCatalog([], dir);
    const p = products.find((x) => x.slug === "kef-q350")!;
    expect(p.finishes).toEqual(q350.finishes);
    expect(p.imageUrl).toBe(q350.imageUrl);
    expect(photoWarnings).toEqual(["no-such-product: no such product in the catalog"]);
  });
  test("no photos folder is fine", async () => {
    const { products, photoWarnings } = await loadCatalog([], join(dir, "missing"));
    expect(photoWarnings).toEqual([]);
    expect(products.every((p) => p.finishes === undefined)).toBe(true);
  });
});
