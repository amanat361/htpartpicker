import { beforeAll, describe, expect, test } from "bun:test";
import { evaluateBuild } from "../compat";
import { builtInHeights, neededSlotQty, parseLayout } from "../catalog/layout";
import { loadGuidedCatalog } from "./catalog-fixture";
import { seriesName } from "./explain";
import { BUDGET_PRESETS, ROOM_PRESETS, defaultAnswers, fitLayoutToRoom, recommendLayout } from "./presets";
import { recommend } from "./recommend";
import type { GuidedAnswers, GuidedProduct, PlanOption } from "./types";

let catalog: GuidedProduct[] = [];
beforeAll(async () => {
  catalog = await loadGuidedCatalog();
});

function answers(over: Partial<GuidedAnswers>): GuidedAnswers {
  return { ...defaultAnswers(), ...over };
}

function errorsOf(o: PlanOption, a: GuidedAnswers) {
  return evaluateBuild({ layout: o.layout, lines: o.lines, room: a.room }).filter((i) => i.severity === "error");
}

/** Within 3% over the target, or at the cheapest build the catalog allows. */
function nearTarget(o: PlanOption, floor: number | null) {
  const ceiling = Math.max(o.target, floor ?? 0) * 1.03;
  expect(o.total).toBeLessThanOrEqual(ceiling);
  if (floor === null || floor <= o.target) expect(o.total).toBeGreaterThanOrEqual(o.target * 0.85);
}

describe("every budget preset x display type", () => {
  for (const display of ["tv", "projector", "recommend"] as const) {
    for (const preset of BUDGET_PRESETS) {
      test(`${display} at ${preset.label}`, () => {
        const a = answers({ budget: preset.value, display });
        const r = recommend(catalog, a);
        expect(r.options.map((o) => o.key)).toEqual(["value", "balanced", "stretch"]);
        for (const o of r.options) {
          expect(errorsOf(o, a)).toEqual([]);
          expect(o.issues.every((i) => i.severity === "warning" || i.severity === "note")).toBe(true);
          nearTarget(o, r.floor);
          expect(o.total).toBeCloseTo(o.lines.reduce((s, l) => s + l.cost, 0), 2);
          if (display !== "recommend") expect(o.displayKind).toBe(display);
          // Every line explains itself.
          for (const l of o.lines) expect(l.why.length).toBeGreaterThan(0);
        }
        // Options climb with the target.
        const [v, b, s] = r.options;
        expect(v!.total).toBeLessThanOrEqual(b!.total + 0.01);
        expect(b!.total).toBeLessThanOrEqual(s!.total + 0.01);
      });
    }
  }
});

describe("plan shape", () => {
  test("speaker quantities follow the layout", () => {
    const a = answers({ budget: 12000, display: "tv" });
    for (const o of recommend(catalog, a).options) {
      const p = parseLayout(o.layout)!;
      const need = neededSlotQty(p, o.lines);
      for (const slot of ["front", "center", "surround", "rear", "height"] as const) {
        const qty = o.lines.filter((l) => l.slot === slot).reduce((s, l) => s + l.qty, 0);
        expect(qty).toBe(need[slot]);
      }
      expect(o.lines.filter((l) => l.slot === "subwoofer").reduce((s, l) => s + l.qty, 0)).toBe(p.subs);
    }
  });

  test("towers with up-firing drivers: buys only the missing heights and says why", () => {
    // Leave the up-firing towers as the only fronts.
    const only = catalog.filter(
      (p) => p.category !== "speaker" || !["tower", "bookshelf"].includes(String(p.specs.role)) || p.slug === "klipsch-reference-premiere-rp-8263fa",
    );
    for (const [layout, buy] of [["7.2.4", 2], ["5.1.2", 0]] as const) {
      const a = answers({ budget: 25000, display: "tv", layout });
      const o = recommend(only, a).options.find((x) => x.layout === layout)!;
      const front = o.lines.find((l) => l.slot === "front")!;
      const heights = o.lines.filter((l) => l.slot === "height");
      expect(builtInHeights(o.lines)).toBeGreaterThanOrEqual(2);
      expect(heights.reduce((n, l) => n + l.qty, 0)).toBe(buy);
      expect(front.why.join(" ")).toContain("Up-firing Atmos drivers built in: 2 of the");
      if (buy > 0) expect(heights[0]!.why).toContain("Only 2 needed, not 4: the fronts have up-firing drivers built in");
      for (const l of heights) expect(l.why.join(" ")).not.toContain("top of the fronts");
      expect(errorsOf(o, a)).toEqual([]);
      expect(evaluateBuild({ layout, lines: o.lines, room: a.room }).some((i) => i.id === "layout-complete")).toBe(true);
    }
  });

  test("timbre: the center comes from the fronts' series when the series has one", () => {
    const a = answers({ budget: 6000, display: "tv" });
    for (const o of recommend(catalog, a).options) {
      const front = o.lines.find((l) => l.slot === "front")!.product;
      const center = o.lines.find((l) => l.slot === "center")!.product;
      const familyHasCenter = catalog.some((p) => p.family === front.family && p.specs.role === "center");
      if (familyHasCenter) expect(center.family).toBe(front.family);
    }
  });

  test("small budgets get a soundbar setup", () => {
    const r = recommend(catalog, answers({ budget: 1500, display: "tv" }));
    for (const o of r.options) {
      expect(o.layout).toBe("soundbar");
      expect(o.lines.map((l) => l.slot).sort()).toEqual(["display", "soundbar"]);
    }
  });

  test("projector plans pair a screen the projector can fill from inside the room", () => {
    const a = answers({ budget: 12000, display: "projector" });
    for (const o of recommend(catalog, a).options) {
      expect(o.lines.some((l) => l.slot === "screen")).toBe(true);
      expect(o.issues.find((i) => i.id === "projector-throw" && i.severity !== "note")).toBeUndefined();
    }
  });

  test("gaming: display and receiver both carry HDMI 2.1", () => {
    const a = answers({ budget: 6000, display: "tv", priorities: { movies: false, gaming: true, music: false, tidy: false } });
    for (const o of recommend(catalog, a).options) {
      const tv = o.lines.find((l) => l.slot === "display")!.product;
      expect(tv.specs.refreshHz as number).toBeGreaterThanOrEqual(120);
      expect(tv.specs.hdmi21Ports as number).toBeGreaterThanOrEqual(1);
      const r = o.lines.find((l) => l.slot === "receiver")?.product;
      if (r) expect(r.specs.hdmi21Inputs as number).toBeGreaterThanOrEqual(1);
    }
  });

  test("music: towers up front", () => {
    const a = answers({ budget: 6000, display: "tv", priorities: { movies: false, gaming: false, music: true, tidy: false } });
    for (const o of recommend(catalog, a).options) {
      expect(o.lines.find((l) => l.slot === "front")!.product.specs.role).toBe("tower");
    }
  });

  test("owned gear costs nothing and stays in the plan", () => {
    const a = answers({ budget: 6000, owned: { displayId: "lg-c6-oled-77", receiverId: "denon-avr-x3800h" } });
    for (const o of recommend(catalog, a).options) {
      const display = o.lines.find((l) => l.slot === "display")!;
      const receiver = o.lines.find((l) => l.slot === "receiver")!;
      expect(display.product._id).toBe("lg-c6-oled-77");
      expect(receiver.product._id).toBe("denon-avr-x3800h");
      expect(display.cost).toBe(0);
      expect(receiver.cost).toBe(0);
      expect(display.owned && receiver.owned).toBe(true);
      expect(errorsOf(o, a)).toEqual([]);
    }
  });

  test("an owned receiver that can't run the layout steps the layout down and says why", () => {
    const a = answers({ budget: 3000, layout: "7.1.4", owned: { displayId: null, receiverId: "denon-avr-s980h" } });
    const b = recommend(catalog, a).options[1]!;
    expect(b.layout).not.toBe("7.1.4");
    expect(b.notes.join(" ")).toContain("can't run 7.1.4");
  });

  test("a kept receiver on a small budget gets speakers, not a soundbar", () => {
    const a = answers({ budget: 1500, owned: { displayId: null, receiverId: "denon-avr-x2800h" } });
    const r = recommend(catalog, a);
    expect(r.options).toHaveLength(3);
    for (const o of r.options) {
      expect(o.layout).not.toBe("soundbar");
      expect(o.lines.find((l) => l.slot === "receiver")?.owned).toBe(true);
      expect(errorsOf(o, a)).toEqual([]);
      nearTarget(o, r.floor);
    }
  });

  test("an explicit layout is kept when it fits", () => {
    const a = answers({ budget: 6000, display: "tv", layout: "7.1.2" });
    for (const o of recommend(catalog, a).options) expect(o.layout).toBe("7.1.2");
  });
});

describe("presets", () => {
  test("layout ladder by budget", () => {
    const room = ROOM_PRESETS.medium.room;
    const none = { movies: false, gaming: false, music: false, tidy: false };
    expect(recommendLayout(1500, room, none)).toBe("soundbar");
    expect(recommendLayout(3000, room, none)).toBe("5.1");
    expect(recommendLayout(6000, room, none)).toBe("5.1.4");
    expect(recommendLayout(12000, room, none)).toBe("7.1.4");
    expect(recommendLayout(25000, room, none)).toBe("7.2.4");
    expect(recommendLayout(2200, room, { ...none, tidy: true })).toBe("soundbar");
  });

  test("the room trims layouts", () => {
    const tight = { ...ROOM_PRESETS.small.room, lengthFt: 11, seatDistanceFt: 10 };
    expect(fitLayoutToRoom("7.1.4", tight)).toBe("5.1.4");
    expect(fitLayoutToRoom("7.2.4", { ...ROOM_PRESETS.medium.room, heightFt: 7 })).toBe("7.2");
    expect(fitLayoutToRoom("7.2.4", ROOM_PRESETS.small.room)).toBe("7.1.4");
  });

  test("series names", () => {
    expect(seriesName({ brand: "KEF", family: "kef-q-meta" })).toBe("KEF Q Meta");
    expect(seriesName({ brand: "Klipsch", family: "klipsch-reference-premiere-iii" })).toBe("Klipsch Reference Premiere III");
    expect(seriesName({ brand: "Bowers & Wilkins", family: "bowers-wilkins-600-s3" })).toBe("Bowers & Wilkins 600 S3");
    expect(seriesName({ brand: "SVS", family: null })).toBe("SVS");
  });
});
