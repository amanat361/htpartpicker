import { describe, expect, test } from "bun:test";
import { builtInHeights, hasBuiltInHeight, neededSlotQty, parseLayout } from "../catalog/layout";
import { evaluateBuild, summarizeBuild, withCandidate } from "./index";
import { good512, klipschR40sa, klipschR41m, klipschR50c, klipschR600f, line, replace, svsPrimeElevation, with_ } from "./fixtures";
import type { BuildContext } from "./types";

/** A tower with an up-firing Atmos driver in its top. */
const tower = with_(klipschR600f, { dolbyEnabled: true }, { name: "Klipsch R-605FA" });
const atmosSurround = with_(klipschR41m, { dolbyEnabled: true });

const with4 = (heights: number | null, layout = "5.1.4"): BuildContext => ({
  ...replace(replace(good512(), "front", tower, 2), "height", heights === null ? null : klipschR40sa, heights ?? undefined),
  layout,
});
const heightIssue = (ctx: BuildContext) => evaluateBuild(ctx).find((i) => /^layout-(missing|short|extra)-height$/.test(i.id));

describe("shared helper", () => {
  test("counts one height per ear-level speaker with a built-in driver", () => {
    expect(builtInHeights([line("front", tower, 2)])).toBe(2);
    expect(builtInHeights([line("front", tower, 2), line("surround", atmosSurround, 2)])).toBe(4);
    expect(builtInHeights([line("front", klipschR600f, 2), line("height", klipschR40sa, 4)])).toBe(0);
  });

  test("height speakers, packs and centers flagged dolbyEnabled are not built-in heights", () => {
    for (const role of ["atmos-module", "height", "in-ceiling", "satellite-pack", "center"]) {
      expect(hasBuiltInHeight(with_(tower, { role }))).toBe(false);
    }
    expect(builtInHeights([line("center", with_(klipschR50c, { dolbyEnabled: true }))])).toBe(0);
  });

  test("the layout's need drops by what is built in, never below zero", () => {
    const need = (layout: string) => neededSlotQty(parseLayout(layout)!, [line("front", tower, 2)]);
    expect(need("7.2.4")).toEqual({ front: 2, center: 1, surround: 2, rear: 2, height: 2, subwoofer: 2 });
    expect(need("5.1.2").height).toBe(0);
    expect(need("5.1").height).toBe(0);
  });
});

describe("layout checks", () => {
  test("built-in heights complete a .2 layout with an empty height slot", () => {
    const issues = evaluateBuild(with4(null, "5.1.2"));
    expect(heightIssue(with4(null, "5.1.2"))).toBeUndefined();
    const ok = issues.find((i) => i.id === "layout-complete")!;
    expect(ok.title).toBe("All 7 speaker positions filled");
    expect(ok.detail).toContain("cover both heights");
    expect(ok.slots).toContain("height");
  });

  test("two modules finish a .4 layout", () => {
    expect(heightIssue(with4(2))).toBeUndefined();
    expect(evaluateBuild(with4(2)).some((i) => i.id === "layout-complete")).toBe(true);
  });

  test("a .4 layout with only the towers asks for two more", () => {
    const i = heightIssue(with4(null))!;
    expect([i.id, i.severity, i.title]).toEqual(["layout-missing-height", "warning", "2 of 4 height speakers"]);
    expect(i.detail).toContain("Add 2 more for 5.1.4, or switch to 5.1.2.");
  });

  test("towers plus a full set of modules gets a note", () => {
    const i = heightIssue(with4(4))!;
    expect([i.id, i.severity, i.title]).toEqual(["layout-extra-height", "note", "6 height speakers, 5.1.4 uses 4"]);
    expect(i.detail).toContain("You need 2 of the Klipsch Reference R-40SA, not 4.");
    expect(i.productIds).toEqual([tower._id, klipschR40sa._id]);
    expect(heightIssue(with4(2, "5.1.2"))!.detail).toContain("You don't need the Klipsch Reference R-40SA. Remove them");
  });

  test("a layout without heights says the drivers go unused", () => {
    const i = heightIssue(with4(null, "5.1"))!;
    expect(i.severity).toBe("note");
    expect(i.detail).toContain("Switch to 5.1.2 to use them");
  });

  test("builds without built-in drivers keep the old checks", () => {
    expect(heightIssue({ ...good512(), layout: "5.1.4" })!.title).toBe("2 of 4 height speakers");
    expect(heightIssue(good512())).toBeUndefined();
  });
});

describe("channels and quantities", () => {
  test("built-in drivers still take receiver channels", () => {
    expect(summarizeBuild(with4(null, "5.1.2")).channelsNeeded).toBe(7);
    // A 7-channel receiver is still two short for 5.1.4.
    expect(evaluateBuild(with4(2)).find((i) => i.id === "receiver-processing")?.title).toContain("7 of 9");
    // Without a valid layout, a tower counts as two channels.
    expect(summarizeBuild({ layout: "?", lines: [line("front", tower, 2)] }).channelsNeeded).toBe(4);
  });

  test("a height candidate defaults to the missing quantity", () => {
    const qty = (ctx: BuildContext) => withCandidate(ctx, svsPrimeElevation, "height").lines.find((l) => l.slot === "height")!.qty;
    expect(qty(with4(null))).toBe(2);
    expect(qty({ ...replace(good512(), "height", null), layout: "5.1.4" })).toBe(4);
  });
});
