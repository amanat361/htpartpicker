import { describe, expect, test } from "bun:test";
import { evaluateBuild, type BuildContext, type Issue, type Room } from "./index";
import * as f from "./fixtures";

const find = (ctx: BuildContext, id: string): Issue | undefined => evaluateBuild(ctx).find((i) => i.id === id);
const ids = (ctx: BuildContext) => evaluateBuild(ctx).map((i) => i.id);

const theater = (projector = f.epsonLs12000, screen = f.matteWhite120, room?: Room): BuildContext => ({
  layout: "5.1",
  room,
  lines: [f.line("display", projector), f.line("screen", screen)],
});

const bigRoom: Room = { widthFt: 15, lengthFt: 22, heightFt: 9, seatDistanceFt: 12 };

describe("projector throw", () => {
  test("fits in a long room", () => {
    const i = find(theater(undefined, undefined, bigRoom), "projector-throw")!;
    expect(i.severity).toBe("ok");
    // 120" 16:9 = 104.6" wide; 1.35-2.84 -> 11.8-24.8 ft.
    expect(i.title).toBe("Throw distance fits: 11.8 to 24.8 ft");
    expect(i.detail).toContain("up to 20 ft");
  });

  test("too short a room is an error with a size that fits", () => {
    const room: Room = { widthFt: 14, lengthFt: 12, heightFt: 8, seatDistanceFt: 9 };
    const i = find(theater(undefined, undefined, room), "projector-throw")!;
    expect(i.severity).toBe("error");
    expect(i.detail).toContain("at least 11.8 ft");
    expect(i.detail).toContain("about 10 ft");
    expect(i.detail).toMatch(/Choose a 101" screen or smaller/);
    expect(i.guide).toBe("projector-throw");
  });

  test("no room: a note with the distance to mount it", () => {
    const i = find(theater(), "projector-throw")!;
    expect(i.severity).toBe("note");
    expect(i.title).toBe("Needs 11.8 to 24.8 ft of throw");
  });

  test("UST gives the distance from the wall in inches", () => {
    const i = find(theater(f.epsonLs800, f.clr100, bigRoom), "projector-throw")!;
    expect(i.severity).toBe("ok");
    expect(i.title).toBe("Place it 14 in from the screen");
  });

  test("screen bigger than the projector's max image", () => {
    const p = f.with_(f.epsonLs800, { maxImageIn: 100 });
    const s = f.with_(f.clr100, { diagonalIn: 120, widthIn: null, heightIn: null });
    const i = find(theater(p, s), "projector-max-image")!;
    expect(i.severity).toBe("warning");
  });
});

describe("projector and screen pairing", () => {
  test("UST on a standard ALR screen warns", () => {
    const i = find(theater(f.epsonLs800, f.alr120), "screen-type")!;
    expect(i.severity).toBe("warning");
    expect(i.title).toBe("Standard ALR screen with a UST projector");
  });

  test("UST on matte white is only a note", () => {
    expect(find(theater(f.epsonLs800, f.matteWhite120), "screen-type")!.severity).toBe("note");
  });

  test("UST on a CLR screen is ok", () => {
    expect(find(theater(f.epsonLs800, f.clr100), "screen-type")!.severity).toBe("ok");
  });

  test("standard throw on a CLR screen warns", () => {
    const i = find(theater(f.epsonLs12000, f.clr100), "screen-type")!;
    expect(i.severity).toBe("warning");
    expect(i.title).toBe("UST screen with a standard projector");
  });

  test("standard throw on matte white raises nothing", () => {
    expect(ids(theater())).not.toContain("screen-type");
  });
});

describe("projector brightness", () => {
  test("bright projector on a 120 inch screen is ok", () => {
    // 2700 x 0.7 x 1.1 / 42.7 sq ft ~ 49 fL.
    const i = find(theater(), "projector-brightness")!;
    expect(i.severity).toBe("ok");
    expect(i.title).toBe("About 49 fL on screen");
  });

  test("dim projector on a big screen warns", () => {
    const dim = f.with_(f.epsonLs12000, { lumens: 1500 });
    const big = f.with_(f.matteWhite120, { diagonalIn: 150, widthIn: null, heightIn: null, gain: 1.0 });
    const i = find(theater(dim, big), "projector-brightness")!;
    // 1500 x 0.7 / 66.8 sq ft ~ 15.7 fL -> note; push it under 12.
    expect(i.severity).toBe("note");
    const dimmer = f.with_(f.epsonLs12000, { lumens: 1000 });
    expect(find(theater(dimmer, big), "projector-brightness")!.severity).toBe("warning");
  });

  test("ALR screen below the living-room target is a note", () => {
    const p = f.with_(f.epsonLs12000, { lumens: 1800 });
    const i = find(theater(p, f.alr120), "projector-brightness")!;
    // 1800 x 0.7 / 42.7 ~ 29.5 fL -> above 25, ok; lower the lumens.
    expect(i.severity).toBe("ok");
    const p2 = f.with_(f.epsonLs12000, { lumens: 1400 });
    expect(find(theater(p2, f.alr120), "projector-brightness")!.title).toBe("Dim with the lights on");
  });

  test("2.35:1 screens use the lit 16:9 frame", () => {
    const scope = f.with_(f.matteWhite120, { aspect: "2.35:1", widthIn: null, heightIn: null });
    // 120" 2.35 is 110.6" wide; the 16:9 frame at that width is 47.8 sq ft.
    const i = find(theater(f.epsonLs12000, scope), "projector-brightness")!;
    expect(i.title).toBe("About 44 fL on screen");
  });
});

describe("screen size vs seat", () => {
  const tvAt = (d: number, tv = f.lgC6_65): BuildContext => ({
    layout: "5.1",
    room: { widthFt: 14, lengthFt: 18, heightFt: 8, seatDistanceFt: d },
    lines: [f.line("display", tv)],
  });

  test("65 inch at 7 ft is ok", () => {
    expect(find(tvAt(7), "viewing-angle")!.severity).toBe("ok");
  });

  test("65 inch at 10 ft is a bit small (note)", () => {
    const i = find(tvAt(10), "viewing-angle")!;
    expect(i.severity).toBe("note");
    expect(i.detail).toContain("27°");
    expect(i.detail).toContain('THX recommends 40° (100")');
  });

  test("65 inch at 14 ft is too small", () => {
    expect(find(tvAt(14), "viewing-angle")!.severity).toBe("warning");
  });

  test("120 inch screen at 6 ft is too big", () => {
    const ctx = theater(undefined, undefined, { widthFt: 15, lengthFt: 22, heightFt: 9, seatDistanceFt: 6 });
    const i = find(ctx, "viewing-angle")!;
    expect(i.severity).toBe("warning");
    expect(i.title).toBe("Screen is too big for your seat");
  });

  test("no room, no viewing-angle check", () => {
    expect(ids(theater())).not.toContain("viewing-angle");
  });
});

describe("fitting the wall", () => {
  test("TV wider than the wall is an error", () => {
    const ctx: BuildContext = { layout: "5.1", room: { widthFt: 6, lengthFt: 12, heightFt: 8, seatDistanceFt: 8 }, lines: [f.line("display", f.sonyBravia85)] };
    expect(find(ctx, "display-wall-width")!.severity).toBe("error");
  });

  test("screen leaving no room for tower fronts warns", () => {
    const room: Room = { widthFt: 9.5, lengthFt: 22, heightFt: 9, seatDistanceFt: 12 };
    const ctx: BuildContext = { ...theater(undefined, undefined, room), lines: [...theater().lines, f.line("front", f.klipschR600f, 2)] };
    const i = find(ctx, "display-wall-width")!;
    expect(i.severity).toBe("warning");
    expect(i.detail).toContain("Klipsch Reference R-600F");
    expect(i.detail).toContain("acoustically transparent");
  });

  test("acoustically transparent screen only needs trim room", () => {
    const room: Room = { widthFt: 9.5, lengthFt: 22, heightFt: 9, seatDistanceFt: 12 };
    const at = f.with_(f.matteWhite120, { acousticallyTransparent: true, material: "Acoustically Transparent" });
    const ctx: BuildContext = { layout: "5.1", room, lines: [f.line("display", f.epsonLs12000), f.line("screen", at), f.line("front", f.klipschR600f, 2)] };
    expect(ids(ctx)).not.toContain("display-wall-width");
  });

  test("tall screen under a low ceiling", () => {
    const room: Room = { widthFt: 15, lengthFt: 22, heightFt: 7, seatDistanceFt: 12 };
    const i = find(theater(undefined, undefined, room), "screen-height")!;
    // 58.9" tall under 84" leaves ~21 in below it: fine. 135" does not.
    expect(i).toBeUndefined();
    const big = f.with_(f.matteWhite120, { diagonalIn: 135, widthIn: null, heightIn: null });
    expect(find(theater(undefined, big, room), "screen-height")!.severity).toBe("warning");
  });

  test("screen taller than the ceiling is an error", () => {
    const room: Room = { widthFt: 20, lengthFt: 30, heightFt: 4, seatDistanceFt: 14 };
    expect(find(theater(undefined, undefined, room), "screen-height")!.severity).toBe("error");
  });
});

describe("pieces that don't belong together", () => {
  test("projector without a screen is a note", () => {
    const ctx: BuildContext = { layout: "5.1", lines: [f.line("display", f.epsonLs12000)] };
    expect(find(ctx, "missing-screen")!.severity).toBe("note");
  });

  test("screen with a TV warns", () => {
    const ctx: BuildContext = { layout: "5.1", lines: [f.line("display", f.lgC6_65), f.line("screen", f.matteWhite120)] };
    expect(find(ctx, "screen-without-projector")!.severity).toBe("warning");
  });
});
