/**
 * Pure helpers over guide source text. Shared by the heading component (ids), the registry
 * tests (table of contents, reading time) and anything else that needs to read an MDX body.
 */

/** Anchor id for a heading: "1. Measure the room" -> "1-measure-the-room". */
export function headingId(text: string): string {
  return text
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-");
}

/** The level-2 headings of an MDX body, in order, as table-of-contents entries. */
export function extractSections(source: string): { id: string; title: string }[] {
  return source
    .split("\n")
    .filter((line) => line.startsWith("## "))
    .map((line) => {
      const title = line.slice(3).trim();
      return { id: headingId(title), title };
    });
}

/** Prose words in an MDX body: tags, link targets, table rules and markdown marks removed. */
export function countWords(source: string): number {
  const text = source
    .replace(/<[^>]+>/g, " ")
    .replace(/\]\([^)]*\)/g, " ")
    .replace(/^\|?[\s|:-]+\|?$/gm, " ")
    .replace(/[#*_|[\]`>]/g, " ");
  return text.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
}

/** Reading time in whole minutes at 230 words per minute, at least 1. */
export function readingMinutes(words: number): number {
  return Math.max(1, Math.round(words / 230));
}
