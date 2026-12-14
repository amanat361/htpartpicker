import { describe, expect, test } from "bun:test";
import { evaluateBuild, type BuildContext, type Issue } from "./index";
import * as f from "./fixtures";

const find = (ctx: BuildContext, id: string): Issue | undefined => evaluateBuild(ctx).find((i) => i.id === id);
const ids = (ctx: BuildContext) => evaluateBuild(ctx).map((i) => i.id);
const addSources = (ctx: BuildContext, ...ps: typeof f.ps5[]) => ({ ...ctx, lines: [...ctx.lines, ...ps.map((p) => f.line("source", p))] });

describe("HDMI 2.1", () => {
  test("console through a receiver with HDMI 2.1 to a 120 Hz TV is ok", () => {
    const i = find(addSources(f.good512(), f.ps5), "hdmi21")!;
    expect(i.severity).toBe("ok");
    expect(i.title).toBe("4K120 works for PlayStation 5 Pro");
  });

  test("60 Hz TV with a 4K120 console warns", () => {
    const ctx = addSources(f.replace(f.good512(), "display", f.samsungQ60_55), f.ps5);
    const i = find(ctx, "hdmi21-display")!;
    expect(i.severity).toBe("warning");
    expect(i.detail).toContain("tops out at 60 Hz");
    expect(i.guide).toBe("hdmi-21-and-earc");
  });

  test("receiver without enough HDMI 2.1 inputs, TV can take the console over eARC", () => {
    const avr = f.with_(f.denonS980, { hdmi21Inputs: 1 });
    const ctx = addSources(f.replace(f.good512(), "receiver", avr), f.ps5, f.xboxX);
    const i = find(ctx, "hdmi21")!;
    expect(i.severity).toBe("note");
    expect(i.detail).toContain("over eARC");
  });

  test("receiver with no HDMI 2.1 and a TV without eARC warns", () => {
    const avr = f.with_(f.denonS980, { hdmi21Inputs: 0 });
    const tv = f.with_(f.lgC6_65, { earc: false });
    const ctx = addSources(f.replace(f.replace(f.good512(), "receiver", avr), "display", tv), f.ps5);
    const i = find(ctx, "hdmi21")!;
    expect(i.severity).toBe("warning");
    expect(i.detail).toContain("no HDMI 2.1 inputs");
  });

  test("TV with fewer HDMI 2.1 ports than consoles, no receiver", () => {
    const ctx: BuildContext = {
      layout: "5.1",
      lines: [f.line("display", f.with_(f.sonyBravia85, { hdmi21Ports: 1 })), f.line("soundbar", f.sonosArc), f.line("source", f.ps5), f.line("source", f.xboxX)],
    };
    expect(find(ctx, "hdmi21")!.severity).toBe("warning");
  });

  test("no 4K120 sources means no HDMI 2.1 issue at all", () => {
    expect(ids(f.replace(f.good512(), "display", f.samsungQ60_55)).filter((x) => x.startsWith("hdmi21"))).toEqual([]);
  });

  test("unknown receiver HDMI 2.1 count stays quiet", () => {
    const avr = f.with_(f.denonS980, { hdmi21Inputs: null });
    expect(ids(addSources(f.replace(f.good512(), "receiver", avr), f.ps5))).not.toContain("hdmi21");
  });
});

describe("Dolby Vision", () => {
  test("DV source on a TV without DV is a note", () => {
    const i = find(f.replace(f.good512(), "display", f.samsungQ60_55), "dolby-vision")!;
    expect(i.severity).toBe("note");
    expect(i.detail).toContain("falls back to HDR10");
    expect(i.guide).toBe("dolby-vision");
  });

  test("DV source on a DV TV is ok", () => {
    expect(find(f.good512(), "dolby-vision")!.severity).toBe("ok");
  });

  test("sources without DV raise nothing", () => {
    const ctx = f.replace(f.replace(f.good512(), "display", f.samsungQ60_55), "source", f.ps5);
    expect(ids(ctx)).not.toContain("dolby-vision");
  });
});

describe("eARC", () => {
  test("TV apps + receiver + TV without eARC is a note", () => {
    const tv = f.with_(f.lgC6_65, { earc: false });
    const i = find(f.replace(f.good512(), "display", tv), "earc")!;
    expect(i.severity).toBe("note");
    expect(i.detail).toContain("Dolby Digital Plus");
  });

  test("disc player through a TV without eARC into a soundbar warns", () => {
    const ctx: BuildContext = {
      layout: "5.1",
      lines: [f.line("display", f.samsungQ60_55), f.line("soundbar", f.sonosArc), f.line("source", f.panasonicUb820)],
    };
    const i = find(ctx, "earc")!;
    expect(i.severity).toBe("warning");
    expect(i.detail).toContain("TrueHD");
  });

  test("both sides with eARC is ok", () => {
    expect(find(f.good512(), "earc")!.severity).toBe("ok");
  });

  test("unknown eARC stays quiet", () => {
    const tv = f.with_(f.lgC6_65, { earc: null });
    expect(ids(f.replace(f.good512(), "display", tv))).not.toContain("earc");
  });
});

describe("HDMI inputs", () => {
  test("more sources than receiver inputs", () => {
    const avr = f.with_(f.denonS980, { hdmiInputs: 1 });
    const ctx = addSources(f.replace(f.good512(), "receiver", avr), f.panasonicUb820);
    const i = find(ctx, "hdmi-inputs")!;
    expect(i.severity).toBe("warning");
    expect(i.title).toBe("2 sources for 1 HDMI input");
  });

  test("TV ports minus the soundbar's eARC port", () => {
    const tv = f.with_(f.lgC6_65, { hdmiPorts: 2 });
    const ctx: BuildContext = {
      layout: "5.1",
      lines: [f.line("display", tv), f.line("soundbar", f.sonosArc), f.line("source", f.appleTv), f.line("source", f.panasonicUb820)],
    };
    expect(find(ctx, "hdmi-inputs")!.detail).toContain("one of them taken by the Sonos Arc Ultra");
  });

  test("enough inputs raises nothing", () => {
    expect(ids(addSources(f.good512(), f.ps5, f.panasonicUb820))).not.toContain("hdmi-inputs");
  });
});
