import { describe, expect, test } from "bun:test";
import {
  defaultSize,
  diagonalForAngle,
  displayAdvice,
  projectorBrowseHref,
  projectorFit,
  screenBrowseHref,
  sizeAdvice,
  throwWindow,
  tvBrowseHref,
  verdictFor,
} from "./screen";
import { formatLength, joinFeet, parseMeters, splitFeet } from "./units";

describe("sizeAdvice", () => {
  test("SMPTE 30 and THX 40 sizes from 10 ft", () => {
    const a = sizeAdvice(10, 100);
    // 30 degrees at 120 in: width 64.3 in, 16:9 diagonal 73.8 in.
    expect(a.smpteIn).toBeCloseTo(73.8, 0);
    // 40 degrees: width 87.4 in, diagonal 100.2 in.
    expect(a.thxIn).toBeCloseTo(100.2, 0);
    expect(a.chosenDeg).toBeCloseTo(39.9, 0);
    expect(a.verdict).toBe("recommended");
    expect(a.scaleMinIn).toBeLessThan(a.smpteIn);
    expect(a.scaleMaxIn).toBeGreaterThan(a.immersiveIn);
  });
  test("verdict bands", () => {
    expect(verdictFor(20)).toBe("too-small");
    expect(verdictFor(28)).toBe("below-smpte");
    expect(verdictFor(30)).toBe("recommended");
    expect(verdictFor(45)).toBe("immersive");
    expect(verdictFor(55)).toBe("too-big");
  });
  test("default size is THX rounded to 5 in", () => {
    expect(defaultSize(10)).toBe(100);
    expect(defaultSize(2)).toBe(40);
  });
  test("diagonalForAngle inverts the viewing angle", () => {
    expect(sizeAdvice(12, diagonalForAngle(36, 12)).chosenDeg).toBeCloseTo(36);
  });
});

describe("displayAdvice", () => {
  test("TV, either, projector by size", () => {
    expect(displayAdvice(75).suits).toBe("tv");
    expect(displayAdvice(98).suits).toBe("either");
    expect(displayAdvice(130).suits).toBe("projector");
  });
});

describe("throw", () => {
  test("window leaves 2 ft for the projector body", () => {
    const w = throwWindow(120, 20);
    expect(w.maxThrowFt).toBe(18);
    expect(w.imageWidthIn).toBeCloseTo(104.59, 1);
    expect(w.maxRatio).toBeCloseTo((18 * 12) / 104.59, 2);
  });
  test("a long throw lens that can't fit", () => {
    const f = projectorFit({ throwRatioMin: 2.5, throwRatioMax: 3 }, 120, 20, 12);
    expect(f.fits).toBe(false);
  });
  test("a zoom range longer than the room still fits, mounted near its short end", () => {
    const f = projectorFit({ throwRatioMin: 1.35, throwRatioMax: 2.84 }, 120, 20, 12);
    expect(f.fits).toBe(true);
    expect(f.fullRange).toBe(false);
    // A quarter into 11.77-24.75 ft: about 15.0 ft, behind a seat at 12 ft.
    expect(f.suggestedFt).toBeCloseTo(f.minFt + 0.25 * (f.maxFt - f.minFt), 6);
    expect(f.suggestedFt).toBeCloseTo(15.01, 1);
    expect(f.mount).toBe("behind");
  });
  test("the suggestion is capped at what the room allows", () => {
    const f = projectorFit({ throwRatioMin: 1.6, throwRatioMax: 2.84 }, 120, 18, 12);
    expect(f.fits).toBe(true);
    expect(f.suggestedFt).toBe(16);
  });
  test("a short throw sits in front of the seats", () => {
    // 100 in: 87.2 in wide, 0.8-1.0 throws 5.8-7.3 ft, suggested ~6.2 ft vs a 12 ft seat.
    const f = projectorFit({ throwRatioMin: 0.8, throwRatioMax: 1 }, 100, 20, 12);
    expect(f.fullRange).toBe(true);
    expect(f.mount).toBe("ahead");
  });
  test("a lens within 1.5 ft of the head is over the main seat", () => {
    const f = projectorFit({ throwRatioMin: 1.3, throwRatioMax: 1.5 }, 110, 20, 12);
    // 110 in: 95.9 in wide, 10.4-12.0 ft, suggested ~10.8 ft.
    expect(f.mount).toBe("over");
  });
});

describe("browse links", () => {
  test("TVs between the SMPTE and immersive sizes", () => {
    expect(tvBrowseHref({ smpteIn: 73.8, immersiveIn: 128.6 })).toBe("/products/tvs?size=73-129");
  });
  test("projectors by max throw ratio", () => {
    expect(projectorBrowseHref(2.0654)).toBe("/products/projectors?throw=-2.06");
  });
  test("screens around the size", () => {
    expect(screenBrowseHref(120)).toBe("/products/screens?diag=110-130");
  });
});

describe("units", () => {
  test("feet and inches", () => {
    expect(splitFeet(12.5)).toEqual({ feet: 12, inches: 6 });
    expect(splitFeet(11.999)).toEqual({ feet: 12, inches: 0 });
    expect(joinFeet("12", "6")).toBe(12.5);
    expect(joinFeet("", "")).toBeNull();
    expect(joinFeet("12", "")).toBe(12);
    expect(joinFeet("x", "1")).toBeNull();
  });
  test("meters", () => {
    expect(parseMeters("3,048")).toBeCloseTo(10);
    expect(parseMeters("")).toBeNull();
  });
  test("formatting", () => {
    expect(formatLength(12.5, "imperial")).toBe("12′ 6″");
    expect(formatLength(12, "imperial")).toBe("12′");
    expect(formatLength(10, "metric")).toBe("3.05 m");
  });
});
