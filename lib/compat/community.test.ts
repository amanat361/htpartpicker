/**
 * Checks shaped by r/hometheater and r/HTBuyingGuides advice (see docs/community-advice.md),
 * plus the Plex-on-Shield Dolby Vision regression. Each test pins whether a finding is an
 * incompatibility (error/warning) or advice (note), so preferences never block a build.
 */
import { describe, expect, test } from "bun:test";
import { checkCandidate, evaluateBuild, type BuildContext, type Issue } from "./index";
import * as f from "./fixtures";

const find = (ctx: BuildContext, id: string): Issue | undefined => evaluateBuild(ctx).find((i) => i.id === id);
const ids = (ctx: BuildContext) => evaluateBuild(ctx).map((i) => i.id);

/** good512 with the Apple TV swapped for an Nvidia Shield (the Plex box). */
const shieldBuild = (display = f.samsungQ60_55): BuildContext => f.replace(f.replace(f.good512(), "source", f.shieldPro), "display", display);

describe("Plex on Shield: Dolby Vision source vs a TV without it (regression)", () => {
  test("Shield on a non-DV TV still raises the Dolby Vision note", () => {
    const i = find(shieldBuild(), "dolby-vision")!;
    expect(i).toBeDefined();
    expect(i.severity).toBe("note");
    expect(i.title).toBe("Display doesn't support Dolby Vision");
    expect(i.detail).toContain("Nvidia Shield TV Pro");
    expect(i.detail).toContain('Samsung Q60D 55"');
    expect(i.detail).toContain("falls back to HDR10");
    expect(i.productIds).toEqual([f.samsungQ60_55._id, f.shieldPro._id]);
    expect(i.slots).toEqual(["display", "source"]);
    expect(i.guide).toBe("dolby-vision");
  });

  test("the note explains the local-file exception for media servers", () => {
    const d = find(shieldBuild(), "dolby-vision")!.detail;
    expect(d).toContain("profile 5");
    expect(d).toContain("Plex");
    expect(d).toContain("wrong colors");
  });

  test("it stays a note: never a warning or error", () => {
    expect(evaluateBuild(shieldBuild()).filter((i) => i.id === "dolby-vision").map((i) => i.severity)).toEqual(["note"]);
  });

  test("adding the Shield to a non-DV TV build is compatible, with the note attached", () => {
    const base = f.replace(f.replace(f.good512(), "source", null), "display", f.samsungQ60_55);
    const r = checkCandidate(base, f.shieldPro, "source");
    expect(r.status).toBe("compatible");
    expect(r.issues.map((i) => i.id)).toContain("dolby-vision");
  });

  test("choosing a non-DV TV for a Shield build is compatible, with the note attached", () => {
    const base = f.replace(f.replace(f.good512(), "source", f.shieldPro), "display", null);
    const r = checkCandidate(base, f.samsungQ60_55, "display");
    expect(r.status).toBe("compatible");
    const dv = r.issues.find((i) => i.id === "dolby-vision")!;
    expect(dv.severity).toBe("note");
    expect(dv.productIds).toContain(f.samsungQ60_55._id);
  });

  test("a non-DV projector gets the same note", () => {
    const ctx: BuildContext = { layout: "5.1", lines: [f.line("display", f.epsonLs12000), f.line("screen", f.matteWhite120), f.line("source", f.shieldPro)] };
    const i = find(ctx, "dolby-vision")!;
    expect(i.severity).toBe("note");
    expect(i.detail).toContain("Epson Pro Cinema LS12000");
  });

  test("Shield on a DV TV plays end to end", () => {
    const i = find(shieldBuild(f.lgC6_65), "dolby-vision")!;
    expect(i.severity).toBe("ok");
    expect(i.detail).toContain("Nvidia Shield TV Pro");
  });

  test("disc players don't get the media-server caveat", () => {
    const ctx = f.replace(f.replace(f.good512(), "source", f.panasonicUb820), "display", f.samsungQ60_55);
    const d = find(ctx, "dolby-vision")!.detail;
    expect(d).toContain("falls back to HDR10");
    expect(d).not.toContain("profile 5");
  });

  test("an SDR-only display names SDR as the fallback", () => {
    const sdr = f.with_(f.samsungQ60_55, { hdr: [] });
    const d = find(shieldBuild(sdr), "dolby-vision")!.detail;
    expect(d).toContain("falls back to SDR");
    expect(d).toContain("no SDR layer");
  });

  test("unknown display HDR support stays quiet", () => {
    expect(ids(shieldBuild(f.with_(f.samsungQ60_55, { hdr: null })))).not.toContain("dolby-vision");
  });
});

describe("speaker power ratings are advice, not limits", () => {
  test("a speaker's suggested minimum above the receiver's rating is a note", () => {
    const ctx = f.replace(f.good512(), "front", f.hungryTower, 2);
    expect(find(ctx, "speaker-power-low")!.severity).toBe("note");
    expect(checkCandidate(f.good512(), f.hungryTower, "front").status).toBe("compatible");
  });

  test("the note points to an amplifier only for near-reference listening", () => {
    const d = find(f.replace(f.good512(), "front", f.hungryTower, 2), "speaker-power-low")!.detail;
    expect(d).toContain("near reference level");
    expect(d).toContain("add an external amplifier");
  });
});

describe("impedance: check published limits", () => {
  const yamaha = (ctx: BuildContext) => f.replace(ctx, "receiver", f.yamahaV6a);

  test("4 ohm speakers with low sensitivity on a 6 ohm receiver warn and say why", () => {
    const tower = f.with_(f.defTechD17, { sensitivityDb: 85 });
    const i = find(yamaha(f.replace(f.good512(), "front", tower, 2)), "impedance")!;
    expect(i.severity).toBe("warning");
    expect(i.detail).toContain("85 dB sensitivity");
  });

  test("4 ohm speakers with unknown sensitivity still warn", () => {
    const tower = f.with_(f.defTechD17, { sensitivityDb: null });
    expect(find(yamaha(f.replace(f.good512(), "front", tower, 2)), "impedance")!.severity).toBe("warning");
  });

  test("sub-4 ohm speakers warn even on a 4 ohm receiver", () => {
    const htib = f.with_(f.klipschR41m, { impedanceOhms: 3 });
    const i = find(f.replace(f.good512(), "surround", htib, 2), "impedance")!;
    expect(i.severity).toBe("warning");
    expect(i.detail).toContain("under 4 ohms");
  });

  test("sub-4 ohm speakers warn when the receiver has no rating", () => {
    const avr = f.with_(f.denonS980, { minImpedanceOhms: null });
    const htib = f.with_(f.klipschR41m, { impedanceOhms: 3.3 });
    const i = find(f.replace(f.replace(f.good512(), "receiver", avr), "surround", htib, 2), "impedance")!;
    expect(i.severity).toBe("warning");
    expect(i.title).toBe("Check the receiver can drive 3.3 ohm speakers");
  });
});

describe("subwoofer outputs", () => {
  test("the ok line doesn't promise per-sub calibration", () => {
    const i = find(f.replace(f.good512(), "subwoofer", f.svsSb1000, 2), "sub-outputs")!;
    expect(i.severity).toBe("ok");
    expect(i.detail).not.toContain("level- and distance-matched");
    expect(i.detail).toContain("Some receivers send the same signal");
  });

  test("one sub on one output just confirms the connection", () => {
    const i = find(f.good512(), "sub-outputs")!;
    expect(i.detail).toBe(`The ${f.denonS980.name} has a subwoofer output for the ${f.svsSb1000.name}.`);
  });
});

describe("in-ceiling surrounds in an Atmos layout", () => {
  test("ceiling surrounds with heights get a placement note", () => {
    const ctx = f.replace(f.good512(), "surround", f.polkRc80i, 2);
    const i = find(ctx, "ceiling-surrounds")!;
    expect(i.severity).toBe("note");
    expect(i.detail).toContain("Polk RC80i");
    expect(i.detail).toContain("5.1.2");
    expect(i.slots).toEqual(["surround"]);
    expect(i.guide).toBe("atmos-heights");
  });

  test("choosing ceiling surrounds stays compatible", () => {
    const r = checkCandidate(f.replace(f.good512(), "surround", null), f.polkRc80i, "surround");
    expect(r.status).toBe("compatible");
    expect(r.issues.map((i) => i.id)).toContain("ceiling-surrounds");
  });

  test("ceiling rears in 7.1.4 are flagged too", () => {
    const ctx = f.replace(f.good714(), "rear", f.polkRc80i, 2);
    expect(find(ctx, "ceiling-surrounds")!.slots).toEqual(["rear"]);
  });

  test("no heights in the layout, no note", () => {
    const ctx: BuildContext = { ...f.replace(f.replace(f.good512(), "height", null), "surround", f.polkRc80i, 2), layout: "5.1" };
    expect(ids(ctx)).not.toContain("ceiling-surrounds");
  });

  test("in-ceiling heights alone raise nothing", () => {
    expect(ids(f.replace(f.good512(), "height", f.polkRc80i, 2))).not.toContain("ceiling-surrounds");
  });
});
