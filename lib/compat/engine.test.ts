import { describe, expect, test } from "bun:test";
import { GUIDE_SLUGS, checkCandidate, evaluateBuild, summarizeBuild, withCandidate, type BuildContext, type Issue } from "./index";
import { lineCost } from "../build/cost";
import { suggestLayouts } from "./context";
import { parseLayout } from "../catalog/layout";
import * as f from "./fixtures";

const RANK = { error: 0, warning: 1, note: 2, ok: 3 } as const;

/** A messy build that triggers many rules at once. */
function messy(): BuildContext {
  return {
    layout: "7.1.4",
    room: { widthFt: 10, lengthFt: 12, heightFt: 8, seatDistanceFt: 14 },
    lines: [
      f.line("display", f.epsonLs12000),
      f.line("screen", f.clr100),
      f.line("receiver", f.yamahaV6a),
      f.line("amplifier", f.emotivaA2),
      f.line("front", f.defTechD17, 2),
      f.line("center", f.svsPrimeCenter),
      f.line("height", f.polkRc80i, 2),
      f.line("subwoofer", f.svsSb1000, 2),
      f.line("source", f.ps5),
      f.line("source", f.xboxX),
      f.line("soundbar", f.sonosArc),
    ],
  };
}

describe("evaluateBuild", () => {
  test("sorted error > warning > note > ok", () => {
    const issues = evaluateBuild(messy());
    expect(issues.length).toBeGreaterThan(8);
    for (let i = 1; i < issues.length; i++) {
      expect(RANK[issues[i - 1]!.severity]).toBeLessThanOrEqual(RANK[issues[i]!.severity]);
    }
  });

  test("every issue is well formed", () => {
    const all: Issue[] = [...evaluateBuild(messy()), ...evaluateBuild(f.good714()), ...evaluateBuild(f.good512())];
    const seen = new Set<string>();
    for (const i of all) {
      expect(i.title.length).toBeGreaterThan(3);
      expect(i.title.length).toBeLessThanOrEqual(60);
      expect(i.detail.length).toBeGreaterThan(20);
      expect(i.detail).not.toContain("undefined");
      expect(i.detail).not.toContain("NaN");
      expect(i.detail).not.toContain("—");
      if (i.guide) expect(GUIDE_SLUGS).toContain(i.guide);
      seen.add(i.id);
    }
    // Ids are unique within a single evaluation.
    const ids = evaluateBuild(messy()).map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("lines with qty 0 are ignored", () => {
    const ctx = { ...f.good512(), lines: f.good512().lines.map((l) => (l.slot === "center" ? { ...l, qty: 0 } : l)) };
    expect(evaluateBuild(ctx).some((i) => i.id === "layout-missing-center")).toBe(true);
  });
});

describe("checkCandidate", () => {
  test("a receiver that can't run the layout is incompatible", () => {
    const ctx = f.replace(f.good714(), "receiver", null);
    const r = checkCandidate(ctx, f.denonS980, "receiver");
    expect(r.status).toBe("incompatible");
    expect(r.issues.some((i) => i.id === "receiver-processing")).toBe(true);
  });

  test("a receiver that fits is compatible", () => {
    const ctx = f.replace(f.good714(), "receiver", null);
    expect(checkCandidate(ctx, f.denonX3800, "receiver").status).toBe("compatible");
  });

  test("efficient 4 ohm towers against a 6 ohm receiver still warn", () => {
    const ctx = f.replace(f.good512(), "receiver", f.yamahaV6a);
    const r = checkCandidate(ctx, f.defTechD17, "front");
    expect(r.issues.find((i) => i.id === "impedance")!.severity).toBe("warning");
  });

  test("inefficient 4 ohm towers against a 6 ohm receiver are a warning", () => {
    const ctx = f.replace(f.good512(), "receiver", f.yamahaV6a);
    const r = checkCandidate(ctx, f.with_(f.defTechD17, { sensitivityDb: 85 }), "front");
    expect(r.status).toBe("warning");
    expect(r.issues.map((i) => i.id)).toContain("impedance");
  });

  test("a different-brand center is compatible with a note attached", () => {
    const r = checkCandidate(f.good512(), f.svsPrimeCenter, "center");
    expect(r.status).toBe("compatible");
    expect(r.issues.map((i) => i.id)).toEqual(["timbre-front"]);
  });

  test("filling part of a slot isn't blamed on the candidate", () => {
    const ctx = f.replace(f.good714(), "height", null);
    const r = checkCandidate(ctx, f.svsPrimeElevation, "height");
    expect(r.status).toBe("compatible");
  });

  test("wrong slot is incompatible", () => {
    const r = checkCandidate(f.good512(), f.svsPrimeTower, "height");
    expect(r.status).toBe("incompatible");
    expect(r.issues[0]!.id).toBe("slot-mismatch");
  });

  test("a third 4K120 console against a receiver with 3 HDMI 2.1 inputs", () => {
    const ctx: BuildContext = { ...f.good512(), lines: [...f.good512().lines, f.line("source", f.ps5), f.line("source", f.xboxX)] };
    const tv = f.with_(f.lgC6_65, { earc: false });
    const ctx2 = f.replace(ctx, "display", tv);
    const extra = f.with_(f.ps5, {}, { name: "PlayStation 5 Slim" });
    const avr = f.with_(f.denonS980, { hdmi21Inputs: 2 });
    const r = checkCandidate(f.replace(ctx2, "receiver", avr), extra, "source");
    expect(r.status).toBe("warning");
  });

  test("speaker candidates take the layout's quantity", () => {
    const ctx = f.replace(f.good714(), "height", null);
    const next = withCandidate(ctx, f.svsPrimeElevation, "height");
    expect(next.lines.find((l) => l.slot === "height")!.qty).toBe(4);
  });

  test("multi slots add instead of replacing", () => {
    const next = withCandidate(f.good512(), f.ps5, "source");
    expect(next.lines.filter((l) => l.slot === "source").length).toBe(2);
  });
});

describe("summarizeBuild", () => {
  test("totals with pair pricing", () => {
    const s = summarizeBuild(f.good512());
    // 2699 TV + 949 AVR + 2x525 towers + 300 center + 1x200 R-41M pair + 1x400 R-40SA pair + 600 sub + 149 Apple TV
    expect(s.total).toBe(2699 + 949 + 1050 + 300 + 200 + 400 + 600 + 149);
    expect(s.pricedLines).toBe(8);
    expect(s.unpricedLines).toBe(0);
    expect(s.speakerCount).toBe(7);
    expect(s.channelsNeeded).toBe(7);
    expect(s.channelsAvailable).toBe(7);
    expect(s.estimatedPowerW).toBeGreaterThan(200);
  });

  test("odd quantities of pair-priced speakers round up to whole pairs", () => {
    expect(lineCost(f.line("center", f.klipschR41m, 3))).toBe(400);
    expect(lineCost(f.line("center", f.klipschR50c, 3))).toBe(900);
  });

  test("unpriced lines are counted, not totaled", () => {
    const unpriced = f.with_(f.svsSb1000, {}, { bestPrice: null, msrp: null });
    const s = summarizeBuild(f.replace(f.good512(), "subwoofer", unpriced));
    expect(s.unpricedLines).toBe(1);
    expect(s.total).toBe(2699 + 949 + 1050 + 300 + 200 + 400 + 149);
  });

  test("msrp is used when there is no street price", () => {
    const msrpOnly = f.with_(f.svsSb1000, {}, { bestPrice: null, msrp: 650 });
    expect(lineCost(f.line("subwoofer", msrpOnly, 2))).toBe(1300);
  });

  test("empty build", () => {
    const s = summarizeBuild({ layout: "5.1", lines: [] });
    expect(s.total).toBeNull();
    expect(s.channelsAvailable).toBeNull();
    expect(s.estimatedPowerW).toBeUndefined();
  });

  test("channels available counts usable amplifier channels, capped by processing", () => {
    expect(summarizeBuild(f.good714()).channelsAvailable).toBe(11);
    expect(summarizeBuild(f.replace(f.good714(), "receiver", f.denonS980)).channelsAvailable).toBe(7);
  });
});

describe("suggestLayouts", () => {
  test("picks the biggest layout that fits, then one with other heights", () => {
    expect(suggestLayouts(parseLayout("7.1.4")!, 9)).toEqual(["5.1.4", "7.1.2"]);
    expect(suggestLayouts(parseLayout("7.1.4")!, 7)).toEqual(["5.1.2", "7.1"]);
    expect(suggestLayouts(parseLayout("9.2.6")!, 11)).toEqual(["7.2.4", "5.2.6"]);
    expect(suggestLayouts(parseLayout("5.1")!, 3)).toEqual([]);
  });
});
