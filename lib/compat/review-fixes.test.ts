import { describe, expect, test } from "bun:test";
import { checkCandidate, evaluateBuild, summarizeBuild, type BuildContext } from "./index";
import * as f from "./fixtures";

const ids = (ctx: BuildContext) => evaluateBuild(ctx).map((i) => i.id);

describe("soundbar layout", () => {
  test("leftover receiver and speakers get one plain note, no raw layout value", () => {
    const ctx: BuildContext = { ...f.good512(), layout: "soundbar" };
    const issues = evaluateBuild(ctx);
    expect(issues.some((i) => i.detail.includes('"soundbar"'))).toBe(false);
    expect(ids(ctx)).not.toContain("layout-invalid");
    const note = issues.find((i) => i.id === "soundbar-layout-parts")!;
    expect(note.severity).toBe("note");
    expect(note.detail).toBe("Your build is set up for a soundbar. Remove the receiver and speakers, or switch to a speaker layout.");
    expect(summarizeBuild(ctx).channelsNeeded).toBe(0);
  });
  test("speakers before a soundbar is added: the note, not a missing-receiver error", () => {
    const ctx: BuildContext = { layout: "soundbar", lines: [f.line("display", f.lgC6_65), f.line("front", f.klipschR600f, 2)] };
    expect(ids(ctx)).toContain("soundbar-layout-parts");
    expect(ids(ctx)).not.toContain("missing-receiver");
  });
  test("soundbar with its own sub stays clean", () => {
    const ctx: BuildContext = { layout: "soundbar", lines: [f.line("display", f.lgC6_65), f.line("soundbar", f.sonosArc), f.line("subwoofer", f.sonosSub)] };
    expect(ids(ctx)).not.toContain("soundbar-layout-parts");
    expect(evaluateBuild(ctx).filter((i) => i.severity === "error" || i.severity === "warning")).toEqual([]);
  });
});

describe("receiver with no speakers", () => {
  test("one warning, not one per position", () => {
    const ctx: BuildContext = { layout: "7.1.4", lines: [f.line("receiver", f.denonX3800)] };
    const warn = evaluateBuild(ctx).filter((i) => i.severity === "warning").map((i) => i.id);
    expect(warn).toContain("missing-speakers");
    expect(warn.filter((id) => id.startsWith("layout-"))).toEqual([]);
  });
});

describe("checkCandidate keeps extra-speaker notes", () => {
  test("heights on a 5.1 build show the layout-extra note", () => {
    const ctx: BuildContext = { ...f.replace(f.good512(), "height", null), layout: "5.1" };
    const r = checkCandidate(ctx, f.klipschR40sa, "height");
    expect(r.issues.map((i) => i.id)).toContain("layout-extra-height");
  });
});

describe("sub-only audio", () => {
  test("a TV and a sub warns that nothing drives the sub", () => {
    const ctx: BuildContext = { layout: "5.1", lines: [f.line("display", f.lgC6_65), f.line("subwoofer", f.svsSb1000)] };
    const i = evaluateBuild(ctx).find((x) => x.id === "missing-sub-driver")!;
    expect(i.severity).toBe("warning");
    expect(i.title).toBe("Subwoofer needs a receiver or soundbar");
  });
});

describe("impedance ok line", () => {
  test("names the unrated speakers instead of claiming every speaker", () => {
    const unrated = f.with_(f.klipschR50c, { impedanceOhms: null });
    const ctx = f.replace(f.good512(), "center", unrated, 1);
    const i = evaluateBuild(ctx).find((x) => x.id === "impedance")!;
    expect(i.severity).toBe("ok");
    expect(i.detail).not.toContain("Every speaker");
    expect(i.detail).toContain(`no impedance rating for the ${unrated.name}`);
  });
});

describe("screen size advice uses the screen's shape", () => {
  test("2.35:1 screen gets a smaller THX diagonal than 16:9", () => {
    const scope = f.with_(f.matteWhite120, { aspect: "2.35:1", widthIn: null, heightIn: null });
    const base: BuildContext = { layout: "5.1", room: f.livingRoom, lines: [f.line("display", f.epsonLs12000), f.line("screen", f.matteWhite120)] };
    const wide: BuildContext = { ...base, lines: [f.line("display", f.epsonLs12000), f.line("screen", scope)] };
    const thx = (ctx: BuildContext) => {
      const d = evaluateBuild(ctx).find((x) => x.id === "viewing-angle")!.detail;
      const m = /THX recommends 40°,? \(?(\d+)"/.exec(d) ?? /40°.*?(\d+)"/.exec(d);
      return m ? Number(m[1]) : null;
    };
    const a = thx(base);
    const b = thx(wide);
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(b!).toBeLessThan(a!);
  });
});
