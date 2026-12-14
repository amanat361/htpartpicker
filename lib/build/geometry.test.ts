import { describe, expect, test } from "bun:test";
import {
  aspectRatio,
  diagonalFromWidth,
  distanceForViewingAngle,
  footLamberts,
  lumensForFootLamberts,
  maxDiagonalForThrow,
  peakSplDb,
  recommendedScreenSize,
  screenAreaSqFt,
  screenHeightFromDiagonal,
  screenWidthFromDiagonal,
  throwDistanceRange,
  viewingAngleDeg,
  widthForViewingAngle,
} from "./geometry";

describe("screen dimensions", () => {
  test("120 inch 16:9 is 104.6 x 58.8", () => {
    expect(screenWidthFromDiagonal(120)).toBeCloseTo(104.59, 1);
    expect(screenHeightFromDiagonal(120)).toBeCloseTo(58.83, 1);
  });
  test("other aspects", () => {
    expect(screenWidthFromDiagonal(120, "2.35:1")).toBeCloseTo(110.6, 0);
    expect(screenWidthFromDiagonal(100, "4:3")).toBeCloseTo(80, 5);
    expect(aspectRatio("bogus")).toBeCloseTo(16 / 9);
  });
  test("diagonal round-trips", () => {
    expect(diagonalFromWidth(screenWidthFromDiagonal(97, "2.35:1"), "2.35:1")).toBeCloseTo(97, 6);
  });
  test("area", () => {
    expect(screenAreaSqFt(120)).toBeCloseTo(42.73, 1);
  });
});

describe("viewing angle", () => {
  test("65 inch at 10 ft is about 27 degrees", () => {
    expect(viewingAngleDeg(screenWidthFromDiagonal(65), 10)).toBeCloseTo(26.8, 0);
  });
  test("inverse functions agree", () => {
    const w = widthForViewingAngle(40, 12);
    expect(viewingAngleDeg(w, 12)).toBeCloseTo(40, 6);
    expect(distanceForViewingAngle(w, 40)).toBeCloseTo(12, 6);
  });
  test("bad input gives 0", () => {
    expect(viewingAngleDeg(60, 0)).toBe(0);
  });
  test("recommended sizes at 10 ft: SMPTE ~74, THX ~100", () => {
    const r = recommendedScreenSize(10);
    expect(r.minIn).toBeCloseTo(73.8, 0);
    expect(r.idealIn).toBeCloseTo(100.2, 0);
    expect(r.maxIn).toBeGreaterThan(r.idealIn);
  });
});

describe("projection", () => {
  test("throw range for a 1.35-2.84 lens at 120 inches", () => {
    const r = throwDistanceRange({ throwRatioMin: 1.35, throwRatioMax: 2.84 }, 120);
    expect(r.minFt).toBeCloseTo(11.77, 1);
    expect(r.maxFt).toBeCloseTo(24.75, 1);
    expect(r.imageWidthIn).toBeCloseTo(104.6, 0);
  });
  test("swapped ratios are normalized", () => {
    const r = throwDistanceRange({ throwRatioMin: 2, throwRatioMax: 1 }, 100);
    expect(r.minFt).toBeLessThan(r.maxFt);
  });
  test("max diagonal for a throw distance", () => {
    expect(maxDiagonalForThrow(1.35, 10)).toBeCloseTo(101.97, 0);
    expect(maxDiagonalForThrow(0, 10)).toBe(0);
  });
  test("foot-lamberts", () => {
    // 2000 lumens on a 100" 1.0 gain screen: 29.7 sq ft -> 67 fL.
    expect(footLamberts(2000, 100, "16:9", 1)).toBeCloseTo(67.4, 0);
    expect(footLamberts(2000, 100, "16:9", 1.3)).toBeCloseTo(87.6, 0);
    expect(lumensForFootLamberts(16, 120)).toBeCloseTo(683.7, 0);
  });
});

describe("SPL", () => {
  test("two 90 dB speakers on 100 W at 1 m", () => {
    expect(peakSplDb(90, 100, 3.28)).toBeCloseTo(113, 0);
  });
  test("distance costs 6 dB per doubling", () => {
    expect(peakSplDb(88, 100, 8) - peakSplDb(88, 100, 16)).toBeCloseTo(6.02, 1);
  });
});
