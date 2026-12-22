/** Shared file loading for the catalog scripts. */
import { readdir } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { applyOverlay, parseOverlays, type OverlaySet } from "../lib/catalog/overlay";
import { isCategory } from "../lib/catalog/types";
import { prepareCatalog, type PreparedCatalog } from "../lib/catalog/validate";

export const CATALOG_DIR = resolve(import.meta.dir, "..", "data", "catalog");
/** Photo, finish and size overlays (docs/photos-brief.md). */
export const PHOTOS_DIR = resolve(import.meta.dir, "..", "data", "photos");

async function jsonFiles(dir: string): Promise<string[]> {
  return (await readdir(dir))
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => join(dir, f));
}

/** Every overlay file in `dir`; none when the folder doesn't exist. */
async function loadOverlays(dir: string): Promise<OverlaySet> {
  const files = await jsonFiles(dir).catch(() => []);
  return parseOverlays(
    await Promise.all(files.map(async (file) => ({ file: basename(file), content: await Bun.file(file).text() }))),
  );
}

/** Load and validate the given files, or every data/catalog/*.json, with the photo overlays merged in. */
export async function loadCatalog(paths: string[] = [], photosDir = PHOTOS_DIR): Promise<PreparedCatalog> {
  const files = paths.length > 0 ? paths.map((p) => resolve(p)) : await jsonFiles(CATALOG_DIR);
  const { overlays, warnings } = await loadOverlays(photosDir);
  const used = new Set<string>();

  const merge = (content: string): string => {
    let rows: unknown;
    try {
      rows = JSON.parse(content);
    } catch {
      return content; // prepareCatalog reports it.
    }
    if (!Array.isArray(rows)) return content;
    return JSON.stringify(
      rows.map((row: unknown) => {
        const slug = (row as { slug?: unknown } | null)?.slug;
        const overlay = typeof slug === "string" ? overlays.get(slug) : undefined;
        if (overlay === undefined) return row;
        used.add(slug as string);
        return applyOverlay(row as Record<string, unknown>, overlay);
      }),
    );
  };

  const inputs = await Promise.all(
    files.map(async (file) => {
      const base = basename(file, ".json");
      return {
        file: basename(file),
        content: merge(await Bun.file(file).text()),
        expectedCategory: isCategory(base) ? base : undefined,
      };
    }),
  );
  // With only some files loaded, a slug from another file isn't unknown.
  if (paths.length === 0) {
    for (const slug of overlays.keys()) {
      if (!used.has(slug)) warnings.push(`${slug}: no such product in the catalog`);
    }
  }
  return { ...prepareCatalog(inputs), photoWarnings: warnings };
}
