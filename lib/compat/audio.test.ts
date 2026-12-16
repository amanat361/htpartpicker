import { describe, expect, test } from "bun:test";
import { evaluateBuild, type BuildContext, type Issue } from "./index";
import * as f from "./fixtures";

const ids = (ctx: BuildContext) => evaluateBuild(ctx).map((i) => i.id);
const find = (ctx: BuildContext, id: string): Issue | undefined => evaluateBuild(ctx).find((i) => i.id === id);
const problems = (ctx: BuildContext) => evaluateBuild(ctx).filter((i) => i.severity === "error" || i.severity === "warning");

describe("clean builds", () => {
  test("5.1.2 build has no errors or warnings", () => {
    expect(problems(f.good512())).toEqual([]);
  });
  test("7.1.4 with receiver + 2-channel amp has no errors or warnings", () => {
    expect(problems(f.good714())).toEqual([]);
  });
  test("passing checks show up as ok", () => {
    const issues = evaluateBuild(f.good714());
    const ok = issues.filter((i) => i.severity === "ok").map((i) => i.id);
    expect(ok).toContain("receiver-channels");
    expect(ok).toContain("layout-complete");
    expect(ok).toContain("impedance");
    expect(ok).toContain("sub-outputs");
    expect(ok).toContain("timbre-front");
    expect(find(f.good714(), "receiver-channels")!.title).toBe("Amplification covers all 11 speakers");
  });
  test("empty build returns nothing", () => {
    expect(evaluateBuild({ layout: "5.1", lines: [] })).toEqual([]);
  });
});

describe("receiver channels and processing", () => {
  test("9-channel receiver with pre-outs on 7.1.4 asks for a 2-channel amp", () => {
    const ctx = f.replace(f.good714(), "amplifier", null);
    const i = find(ctx, "receiver-amplification")!;
    expect(i.severity).toBe("error");
    expect(i.title).toBe("Receiver powers 9 of 11 speakers");
    expect(i.detail).toContain("Denon AVR-X3800H");
    expect(i.detail).toContain("Add a 2-channel amplifier on its pre-outs");
    expect(i.detail).toContain("drop to 5.1.4 or 7.1.2");
    expect(i.guide).toBe("external-amplifiers");
  });

  test("7-channel processing can't do 7.1.4, and amps can't fix it", () => {
    const ctx = f.replace(f.good714(), "receiver", f.denonS980);
    const i = find(ctx, "receiver-processing")!;
    expect(i.severity).toBe("error");
    expect(i.detail).toContain("processes 7 channels; your 7.1.4 layout needs 11");
    expect(i.detail).toContain("drop to 5.1.2 or 7.1");
    expect(i.guide).toBe("receiver-channels");
    // The amplification error would be redundant noise.
    expect(ids(ctx)).not.toContain("receiver-amplification");
  });

  test("amplifier on a receiver without pre-outs is flagged and adds nothing", () => {
    const ctx: BuildContext = { ...f.good512(), lines: [...f.good512().lines, f.line("amplifier", f.emotivaA2)] };
    const i = find(ctx, "amplifier-no-preouts")!;
    expect(i.severity).toBe("warning");
    expect(i.productIds).toContain(f.emotivaA2._id);
  });

  test("receiver without pre-outs short of channels suggests a bigger receiver", () => {
    const ctx: BuildContext = { ...f.good714(), layout: "7.1.2", lines: f.replace(f.replace(f.good714(), "amplifier", null), "receiver", f.yamahaV6a).lines.map((l) => (l.slot === "height" ? { ...l, qty: 2 } : l)) };
    // Yamaha RX-V6A: 7 amps, 7 processing -> processing error, not amp error.
    expect(find(ctx, "receiver-processing")!.detail).toContain("needs 9");
  });

  test("receiver with spare processing but no pre-outs", () => {
    const avr = f.with_(f.denonX3800, { preOuts: false });
    const ctx = f.replace(f.replace(f.good714(), "amplifier", null), "receiver", avr);
    const i = find(ctx, "receiver-amplification")!;
    expect(i.detail).toContain("has no pre-outs");
    expect(i.detail).toContain("Choose a receiver with 11 channels");
    expect(i.guide).toBe("receiver-channels");
  });

  test("unknown pre-outs with an amplifier gives a note, not an error", () => {
    const avr = f.with_(f.denonX3800, { preOuts: null });
    const ctx = f.replace(f.good714(), "receiver", avr);
    expect(find(ctx, "amplifier-preouts-unknown")!.severity).toBe("note");
    expect(find(ctx, "receiver-amplification")!.severity).toBe("error");
  });

  test("processor with no amplifiers needs power amps", () => {
    const ctx = f.replace(f.replace(f.good714(), "amplifier", null), "receiver", f.marantzAv30);
    const i = find(ctx, "receiver-amplification")!;
    expect(i.severity).toBe("error");
    expect(i.title).toBe("Processor needs power amplifiers");
  });

  test("processor with too few amplifier channels", () => {
    const ctx = f.replace(f.replace(f.good714(), "amplifier", f.emotivaA7), "receiver", f.marantzAv30);
    const i = find(ctx, "receiver-amplification")!;
    expect(i.title).toBe("Amplifiers power 7 of 11 speakers");
    expect(i.detail).toContain("4 more channels");
  });

  test("processor with enough amplifier channels passes", () => {
    const ctx = f.replace(f.replace(f.good714(), "amplifier", f.monolith4, 1), "receiver", f.marantzAv30);
    const withA7: BuildContext = { ...ctx, lines: [...ctx.lines.filter((l) => l.slot !== "amplifier"), f.line("amplifier", f.emotivaA7, 2)] };
    expect(find(withA7, "receiver-channels")!.severity).toBe("ok");
    expect(problems(withA7).filter((i) => i.id.startsWith("receiver"))).toEqual([]);
  });

  test("no Atmos decoding with heights is an error", () => {
    const avr = f.with_(f.denonS980, { atmos: false });
    const i = find(f.replace(f.good512(), "receiver", avr), "receiver-atmos")!;
    expect(i.severity).toBe("error");
    expect(i.detail).toContain("switch to 5.1");
    expect(i.guide).toBe("atmos-heights");
  });

  test("non-Atmos receiver is fine without heights", () => {
    const avr = f.with_(f.denonS980, { atmos: false });
    const ctx: BuildContext = { ...f.replace(f.replace(f.good512(), "receiver", avr), "height", null), layout: "5.1" };
    expect(ids(ctx)).not.toContain("receiver-atmos");
  });
});

describe("impedance and power", () => {
  test("efficient 4 ohm towers on a 6 ohm receiver still warn", () => {
    const ctx = f.replace(f.replace(f.good512(), "receiver", f.yamahaV6a), "front", f.defTechD17, 2);
    const i = find(ctx, "impedance")!;
    expect(i.severity).toBe("warning");
    expect(i.title).toBe("4 ohm speakers on a 6 ohm receiver");
    expect(i.detail).toContain("Definitive Technology Dymension DM70");
    expect(i.detail).toContain("check the receiver manual");
    expect(i.productIds).toEqual([f.yamahaV6a._id, f.defTechD17._id]);
    expect(i.guide).toBe("speaker-impedance");
  });

  test("4 ohm speakers on a 4 ohm-rated receiver are fine", () => {
    const ctx = f.replace(f.good512(), "front", f.defTechD17, 2);
    expect(find(ctx, "impedance")!.severity).toBe("ok");
  });

  test("unknown receiver rating turns 4 ohm speakers into a note", () => {
    const avr = f.with_(f.yamahaV6a, { minImpedanceOhms: null });
    const ctx = f.replace(f.replace(f.good512(), "receiver", avr), "front", f.defTechD17, 2);
    const i = find(ctx, "impedance")!;
    expect(i.severity).toBe("note");
    expect(i.title).toBe("Check the receiver can drive 4 ohm speakers");
    expect(i.productIds).toEqual([avr._id, f.defTechD17._id]);
  });

  test("unknown receiver rating with 8 ohm speakers raises nothing", () => {
    const avr = f.with_(f.yamahaV6a, { minImpedanceOhms: null });
    const ctx = f.replace(f.good512(), "receiver", avr);
    expect(ids(ctx)).not.toContain("impedance");
  });

  test("speakers wanting more than the receiver's rated power", () => {
    const ctx = f.replace(f.good512(), "front", f.hungryTower, 2);
    const i = find(ctx, "speaker-power-low")!;
    // A maker's suggested amp power is advice, not an incompatibility.
    expect(i.severity).toBe("note");
    expect(i.title).toBe("Below the speakers' suggested power");
    expect(i.detail).toContain("100 W as the lowest suggested");
    expect(i.detail).toContain("suggestion rather than a requirement");
    expect(i.detail).toContain("rated 90 W per channel");
  });

  test("normal speakers on a normal receiver raise no power issue", () => {
    expect(ids(f.good512()).filter((x) => x.startsWith("speaker-power"))).toEqual([]);
  });

  test("low-sensitivity fronts in a big room get a headroom note", () => {
    const room = { widthFt: 18, lengthFt: 24, heightFt: 9, seatDistanceFt: 15 };
    const ctx = { ...f.replace(f.good512(), "front", f.lowSensBookshelf, 2), room };
    const i = find(ctx, "front-headroom")!;
    expect(i.severity).toBe("note");
    expect(i.detail).toContain("84 dB");
    expect(i.detail).toContain("15 ft");
  });

  test("efficient fronts don't get the headroom note", () => {
    const room = { widthFt: 18, lengthFt: 24, heightFt: 9, seatDistanceFt: 15 };
    expect(ids({ ...f.good512(), room })).not.toContain("front-headroom");
  });

  test("no headroom note without a room", () => {
    expect(ids(f.replace(f.good512(), "front", f.lowSensBookshelf, 2))).not.toContain("front-headroom");
  });
});

describe("subwoofers", () => {
  test("more subs than outputs is a Y-splitter note", () => {
    const ctx = f.replace(f.good512(), "subwoofer", f.svsSb1000, 3);
    const i = find(ctx, "sub-outputs")!;
    expect(i.severity).toBe("note");
    expect(i.title).toBe("3 subwoofers on 2 sub outputs");
    expect(i.detail).toContain("Y-cable");
  });

  test("subs within outputs is ok", () => {
    expect(find(f.replace(f.good512(), "subwoofer", f.svsSb1000, 2), "sub-outputs")!.severity).toBe("ok");
  });

  test("no sub on a .1 layout with bookshelf fronts warns", () => {
    const ctx = f.replace(f.replace(f.good512(), "subwoofer", null), "front", f.svsPrimeSat, 2);
    expect(find(ctx, "layout-sub-missing")!.severity).toBe("warning");
  });

  test("no sub with tower fronts is only a note", () => {
    const i = find(f.replace(f.good512(), "subwoofer", null), "layout-sub-missing")!;
    expect(i.severity).toBe("note");
    expect(i.detail).toContain("38 Hz");
  });

  test(".2 layout with one sub notes the shortfall", () => {
    const ctx = { ...f.good512(), layout: "5.2.2" };
    const i = find(ctx, "layout-sub-short")!;
    expect(i.severity).toBe("note");
    expect(i.title).toBe("1 of 2 subwoofers");
  });
});

describe("layout gaps", () => {
  test("heights in the layout but none chosen", () => {
    const i = find(f.replace(f.good512(), "height", null), "layout-missing-height")!;
    expect(i.severity).toBe("warning");
    expect(i.detail).toContain("needs 2 height speakers");
    expect(i.detail).toContain("switch to 5.1");
    expect(i.guide).toBe("atmos-heights");
  });

  test("fewer heights than the layout needs", () => {
    const ctx = f.replace(f.good714(), "height", f.svsPrimeElevation, 2);
    const i = find(ctx, "layout-short-height")!;
    expect(i.title).toBe("2 of 4 height speakers");
    expect(ids(ctx)).not.toContain("layout-complete");
  });

  test("missing center on a 5.1 layout", () => {
    const i = find(f.replace(f.good512(), "center", null), "layout-missing-center")!;
    expect(i.severity).toBe("warning");
    expect(i.title).toBe("No center speaker");
    expect(i.guide).toBe("matching-speakers");
  });

  test("missing surrounds", () => {
    expect(find(f.replace(f.good512(), "surround", null), "layout-missing-surround")!.severity).toBe("warning");
  });

  test("speakers the layout doesn't use get a note", () => {
    const ctx = { ...f.good512(), layout: "5.1" };
    const i = find(ctx, "layout-extra-height")!;
    expect(i.severity).toBe("note");
    expect(i.title).toBe("Height speakers not used by 5.1");
  });

  test("a 2.1 layout needs no center or surrounds", () => {
    const ctx: BuildContext = {
      layout: "2.1",
      lines: [f.line("display", f.lgC6_65), f.line("receiver", f.denonS980), f.line("front", f.klipschR600f, 2), f.line("subwoofer", f.svsSb1000)],
    };
    expect(problems(ctx)).toEqual([]);
    expect(find(ctx, "layout-complete")!.title).toBe("All 2 speaker positions filled");
  });

  test("an unknown layout gets one note", () => {
    const ctx = { ...f.good512(), layout: "13.1" };
    expect(find(ctx, "layout-invalid")!.severity).toBe("note");
  });
});

describe("missing essentials", () => {
  test("no display", () => {
    const i = find(f.replace(f.good512(), "display", null), "missing-display")!;
    expect(i.severity).toBe("warning");
  });

  test("speakers with no receiver or soundbar", () => {
    const ctx = f.replace(f.good512(), "receiver", null);
    const i = find(ctx, "missing-receiver")!;
    expect(i.severity).toBe("error");
    expect(ids(ctx)).not.toContain("receiver-channels");
  });

  test("receiver with no speakers", () => {
    const ctx: BuildContext = { layout: "5.1", lines: [f.line("display", f.lgC6_65), f.line("receiver", f.denonS980)] };
    expect(find(ctx, "missing-speakers")!.severity).toBe("warning");
  });

  test("display only: no sound system", () => {
    const ctx: BuildContext = { layout: "5.1", lines: [f.line("display", f.lgC6_65)] };
    expect(ids(ctx)).toEqual(["missing-audio"]);
  });

  test("amplifier with no receiver", () => {
    const ctx: BuildContext = { layout: "5.1", lines: [f.line("display", f.lgC6_65), f.line("amplifier", f.emotivaA7)] };
    expect(find(ctx, "amplifier-no-receiver")!.severity).toBe("error");
  });
});

describe("soundbar builds", () => {
  const base = (): BuildContext => ({ layout: "5.1.2", lines: [f.line("display", f.lgC6_65), f.line("soundbar", f.sonosArc)] });

  test("a soundbar on an eARC TV is clean and skips receiver and layout rules", () => {
    const issues = evaluateBuild(base());
    expect(issues.filter((i) => i.severity !== "ok")).toEqual([]);
    expect(issues.map((i) => i.id).some((x) => x.startsWith("layout-") || x.startsWith("receiver"))).toBe(false);
  });

  test("passive speakers on a soundbar are an error", () => {
    const ctx = { ...base(), lines: [...base().lines, f.line("surround", f.klipschR41m, 2)] };
    expect(find(ctx, "soundbar-passive-speakers")!.severity).toBe("error");
  });

  test("third-party sub on a soundbar warns", () => {
    const ctx = { ...base(), lines: [...base().lines, f.line("subwoofer", f.svsSb1000)] };
    expect(find(ctx, "soundbar-sub-brand")!.severity).toBe("warning");
  });

  test("same-brand sub is fine", () => {
    const ctx = { ...base(), lines: [...base().lines, f.line("subwoofer", f.sonosSub)] };
    expect(problems(ctx)).toEqual([]);
  });

  test("soundbar and receiver together is a note and the receiver rules run", () => {
    const ctx = { ...f.good512(), lines: [...f.good512().lines, f.line("soundbar", f.sonosArc)] };
    expect(find(ctx, "soundbar-and-receiver")!.severity).toBe("note");
    expect(ids(ctx)).toContain("receiver-channels");
  });
});

describe("timbre matching", () => {
  test("center from another brand", () => {
    const i = find(f.replace(f.good512(), "center", f.svsPrimeCenter), "timbre-front")!;
    expect(i.severity).toBe("note");
    expect(i.title).toBe("Center and fronts from different brands");
    expect(i.guide).toBe("matching-speakers");
  });

  test("same brand, different series", () => {
    const i = find(f.replace(f.good714(), "center", f.svsUltraCenter), "timbre-front")!;
    expect(i.title).toBe("Center and fronts from different series");
  });

  test("same series is ok", () => {
    expect(find(f.good714(), "timbre-front")!.severity).toBe("ok");
  });
});
