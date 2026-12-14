import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { checkCandidate, summarizeBuild, type BuildContext } from "./index";
import * as f from "./fixtures";

describe("slot eligibility", () => {
  const ctx: BuildContext = { layout: "5.1.2", lines: [f.line("receiver", f.denonX3800)] };

  test("a center speaker checked for Front L/R is incompatible and says why", () => {
    const r = checkCandidate(ctx, f.klipschR50c, "front");
    expect(r.status).toBe("incompatible");
    expect(r.issues[0]!.title).toBe("Not a front speaker");
    expect(r.issues[0]!.detail).toContain("is a center speaker");
    expect(r.issues[0]!.detail).toContain("Front L/R takes towers or bookshelf speakers");
  });

  test("an Atmos module checked for Front L/R is incompatible", () => {
    const r = checkCandidate(ctx, f.klipschR40sa, "front");
    expect(r.status).toBe("incompatible");
    expect(r.issues[0]!.title).toBe("Not a front speaker");
    expect(r.issues[0]!.detail).toContain("an Atmos module");
  });

  test("a tower checked for Heights reads as not a height speaker", () => {
    expect(checkCandidate(ctx, f.klipschR600f, "height").issues[0]!.title).toBe("Not a height speaker");
  });

  test("a different category keeps the plain slot wording", () => {
    expect(checkCandidate(ctx, f.svsSb1000, "front").issues[0]!.title).toBe("Doesn't fit Front L/R");
  });

  test("eligible speakers still check normally", () => {
    expect(checkCandidate(ctx, f.klipschR600f, "front").status).not.toBe("incompatible");
    expect(checkCandidate(ctx, f.klipschR41m, "center").status).not.toBe("incompatible");
  });
});

describe("power estimate", () => {
  test("is rounded to 10 W, an estimate never shown as exact", () => {
    const w = summarizeBuild(f.good512()).estimatedPowerW!;
    expect(w % 10).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Catalog data checks
// ---------------------------------------------------------------------------

const DIR = join(import.meta.dir, "../../data/catalog");
type Row = { slug: string; category: string; highlights: string[]; specs: Record<string, unknown> };
const rows: Row[] = readdirSync(DIR)
  .filter((n) => n.endsWith(".json"))
  .flatMap((n) => JSON.parse(readFileSync(join(DIR, n), "utf8")) as Row[]);

describe("catalog data", () => {
  test("highlights state what a product does, never what it lacks", () => {
    const negative = /\b(no|not|without|lacks?|missing|only|none|doesn'?t|isn'?t|can'?t|capped)\b|sold separately/i;
    const bad = rows.flatMap((p) =>
      p.highlights.filter((h) => negative.test(h) && !/when not in use/i.test(h)).map((h) => `${p.slug}: ${h}`),
    );
    expect(bad).toEqual([]);
  });

  test("PlayStation 5 consoles output 4K120 over HDMI 2.1, not 8K", () => {
    const ps = rows.filter((p) => /playstation-5/.test(p.slug));
    expect(ps.length).toBeGreaterThanOrEqual(2);
    for (const p of ps) {
      expect(p.specs.maxResolution).toBe("4K");
      expect(p.specs.maxRefreshHz).toBe(120);
      expect(p.specs.needsHdmi21).toBe(true);
    }
  });

  test("receiver minimum impedance matches the manufacturer manuals we checked", () => {
    const z = (slug: string) => rows.find((p) => p.slug === slug)?.specs.minImpedanceOhms;
    // Yamaha: 6 ohms for every channel (4 ohm fronts allowed); Sony STR-AN1000: 6-16 ohms.
    for (const s of ["yamaha-rx-v4a", "yamaha-rx-v6a", "yamaha-rx-a2a", "yamaha-rx-a4a", "yamaha-rx-a6a", "yamaha-rx-a8a", "sony-str-an1000"]) {
      expect(z(s)).toBe(6);
    }
    // Onkyo, Pioneer and Integra: 4-16 ohms with the impedance setting.
    for (const s of ["onkyo-tx-rz50", "pioneer-elite-vsx-lx305", "pioneer-elite-vsx-lx805", "integra-drx-3-4", "integra-drx-8-4"]) {
      expect(z(s)).toBe(4);
    }
  });
});
