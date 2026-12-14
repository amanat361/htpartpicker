/** Shared file loading for the catalog scripts. */
import { readdir } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { isCategory } from "../lib/catalog/types";
import { prepareCatalog, type PreparedCatalog } from "../lib/catalog/validate";

export const CATALOG_DIR = resolve(import.meta.dir, "..", "data", "catalog");

/** Load and validate the given files, or every data/catalog/*.json. */
export async function loadCatalog(paths: string[] = []): Promise<PreparedCatalog> {
  const files =
    paths.length > 0
      ? paths.map((p) => resolve(p))
      : (await readdir(CATALOG_DIR))
          .filter((f) => f.endsWith(".json"))
          .sort()
          .map((f) => join(CATALOG_DIR, f));
  const inputs = await Promise.all(
    files.map(async (file) => {
      const base = basename(file, ".json");
      return {
        file: basename(file),
        content: await Bun.file(file).text(),
        expectedCategory: isCategory(base) ? base : undefined,
      };
    }),
  );
  return prepareCatalog(inputs);
}
