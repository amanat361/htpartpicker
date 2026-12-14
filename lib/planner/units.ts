/**
 * Length units for the room planner. Everything is stored and computed in
 * feet; the inputs show feet + inches or meters.
 */

export type UnitSystem = "imperial" | "metric";

export const FT_PER_M = 1 / 0.3048;
export const M_PER_FT = 0.3048;

export function ftToM(ft: number): number {
  return ft * M_PER_FT;
}

export function mToFt(m: number): number {
  return m * FT_PER_M;
}

/** Whole feet and inches (inches rounded to `inchStep`, carrying 12 in into a foot). */
export function splitFeet(ft: number, inchStep = 1): { feet: number; inches: number } {
  if (!Number.isFinite(ft) || ft <= 0) return { feet: 0, inches: 0 };
  const totalIn = Math.round((ft * 12) / inchStep) * inchStep;
  const feet = Math.floor(totalIn / 12 + 1e-9);
  const inches = Math.round((totalIn - feet * 12) * 100) / 100;
  return { feet, inches };
}

/** Feet from a feet field and an inches field; blank fields count as 0, both blank is null. */
export function joinFeet(feetText: string, inchesText: string): number | null {
  const f = feetText.trim();
  const i = inchesText.trim();
  if (f === "" && i === "") return null;
  const feet = f === "" ? 0 : Number(f);
  const inches = i === "" ? 0 : Number(i);
  if (!Number.isFinite(feet) || !Number.isFinite(inches) || feet < 0 || inches < 0) return null;
  return feet + inches / 12;
}

/** Feet from a meters field; null when blank or not a number. */
export function parseMeters(text: string): number | null {
  const t = text.trim().replace(",", ".");
  if (t === "") return null;
  const m = Number(t);
  if (!Number.isFinite(m) || m < 0) return null;
  return mToFt(m);
}

/** "12′ 6″" (imperial) or "3.81 m" (metric). */
export function formatLength(ft: number, units: UnitSystem): string {
  if (units === "metric") return `${ftToM(ft).toFixed(2)} m`;
  const { feet, inches } = splitFeet(ft);
  if (inches === 0) return `${feet}′`;
  if (feet === 0) return `${inches}″`;
  return `${feet}′ ${inches}″`;
}

/** Short form for tight diagram labels: "12′6″" or "3.8 m". */
export function formatLengthShort(ft: number, units: UnitSystem): string {
  if (units === "metric") return `${ftToM(ft).toFixed(1)} m`;
  const { feet, inches } = splitFeet(ft);
  return inches === 0 ? `${feet}′` : `${feet}′${inches}″`;
}

/** Inches as "54 in" or "137 cm". */
export function formatInches(inches: number, units: UnitSystem): string {
  if (units === "metric") return `${Math.round(inches * 2.54)} cm`;
  return `${Math.round(inches)} in`;
}
