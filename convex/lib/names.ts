/**
 * Display names nobody can pick: the site's own name, which staff picks are
 * published under (STAFF_NAME in convex/community.ts), and close variants of
 * it ("HTPartPicker", "ht-part picker", "HT Part P1cker Official").
 */

const RESERVED = ["htpartpicker"];

/** Digits and symbols people swap in for letters. */
const LOOKALIKE: Record<string, string> = {
  "0": "o",
  "1": "i",
  "!": "i",
  "|": "i",
  "3": "e",
  "4": "a",
  "@": "a",
  "5": "s",
  "$": "s",
  "7": "t",
};

/** Lowercase, accents and spacing stripped, lookalikes folded to letters. */
export function nameKey(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[0-9!|@$]/g, (c) => LOOKALIKE[c] ?? c)
    .replace(/l/g, "i")
    .replace(/[^a-z]/g, "");
}

const RESERVED_KEYS = RESERVED.map(nameKey);

/** True when `name` is the site's name or reads like it. */
export function isReservedName(name: string): boolean {
  const key = nameKey(name);
  return key.length > 0 && RESERVED_KEYS.some((r) => key.includes(r));
}
