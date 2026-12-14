import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CATEGORIES, facetsFor } from "@/lib/catalog/categories";
import { GUIDE_SLUGS } from "@/lib/compat/types";
import { computeStats, renderStats } from "./generate";
import { ALL_GUIDE_SLUGS, GUIDE_BODIES, GUIDES, GUIDE_TOPICS } from "./index";
import { countWords, headingId } from "./text";

const dir = import.meta.dir;
const read = (slug: string) => readFileSync(join(dir, `${slug}.mdx`), "utf8");

/** Components the MDX map provides (components/guides/mdx.tsx). */
const KNOWN_TAGS = new Set(["InShort", "SpeakerAngles", "HeightAngles", "ThrowDiagram", "ViewingAngle", "SubPlacement", "HdmiPaths"]);

const SITE_ROUTES = new Set(["/build", "/planner", "/guided", "/guides", "/products", "/compare", "/builds"]);

describe("guides", () => {
  test("every compat guide slug has a guide, plus start-here", () => {
    for (const slug of GUIDE_SLUGS) expect(GUIDES.some((g) => g.slug === slug)).toBe(true);
    expect(GUIDES.map((g) => g.slug).sort()).toEqual([...ALL_GUIDE_SLUGS].sort());
    expect(Object.keys(GUIDE_BODIES).sort()).toEqual([...ALL_GUIDE_SLUGS].sort());
    for (const slug of ALL_GUIDE_SLUGS) expect(existsSync(join(dir, `${slug}.mdx`))).toBe(true);
  });

  test("stats.generated.ts is up to date (run bun content/guides/generate.ts)", () => {
    expect(readFileSync(join(dir, "stats.generated.ts"), "utf8")).toBe(renderStats(computeStats()));
  });

  test("every topic has guides and every guide a known topic", () => {
    for (const t of GUIDE_TOPICS) expect(GUIDES.some((g) => g.topic === t.id)).toBe(true);
  });

  for (const guide of GUIDES) {
    describe(guide.slug, () => {
      const src = read(guide.slug);

      test("600 to 1200 words, opens with In short", () => {
        const words = countWords(src);
        expect(words).toBeGreaterThanOrEqual(600);
        expect(words).toBeLessThanOrEqual(1200);
        expect(src.trimStart().startsWith("<InShort>")).toBe(true);
      });

      test("no em or en dashes, no unicode arrows", () => {
        expect(src).not.toMatch(/[–—←-⇿]/);
        expect(guide.title + guide.description).not.toMatch(/[–—]/);
      });

      test("headings are unique and have ids", () => {
        const ids = guide.sections.map((s) => s.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const s of guide.sections) expect(s.id).toBe(headingId(s.title));
        expect(ids.length).toBeGreaterThanOrEqual(4);
      });

      test("uses only known components", () => {
        for (const m of src.matchAll(/<([A-Z][A-Za-z]+)/g)) expect(KNOWN_TAGS.has(m[1])).toBe(true);
      });

      test("internal links resolve to real routes, categories, filters and guides", () => {
        const hrefs = [...src.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]).concat(guide.related.map((r) => r.href));
        expect(hrefs.length).toBeGreaterThan(0);
        for (const href of hrefs) {
          expect(href.startsWith("/")).toBe(true);
          const url = new URL(href, "https://x.test");
          const parts = url.pathname.split("/").filter(Boolean);
          if (parts[0] === "guides" && parts[1]) {
            expect(ALL_GUIDE_SLUGS as readonly string[]).toContain(parts[1]);
          } else if (parts[0] === "products" && parts[1]) {
            const cat = CATEGORIES.find((c) => c.slug === parts[1]);
            expect(cat).toBeDefined();
            const facetIds = new Set(facetsFor(cat!.key).map((f) => f.id));
            for (const key of url.searchParams.keys()) {
              if (key === "sort") continue;
              expect(facetIds.has(key)).toBe(true);
            }
          } else {
            expect(SITE_ROUTES.has(url.pathname)).toBe(true);
          }
        }
      });

      test("related parts point at the category they name", () => {
        for (const r of guide.related) {
          const cat = CATEGORIES.find((c) => c.key === r.category)!;
          expect(r.href.startsWith(`/products/${cat.slug}`)).toBe(true);
        }
      });
    });
  }
});
