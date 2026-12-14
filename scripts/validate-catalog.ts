/**
 * Validate data/catalog/*.json against the catalog schemas and print a report
 * per file. Read-only: never writes to the catalog.
 *
 *   bun scripts/validate-catalog.ts            # summary + invalid rows
 *   bun scripts/validate-catalog.ts --verbose  # also warnings and auto-fixes
 *   bun scripts/validate-catalog.ts --json     # machine-readable report
 *   bun scripts/validate-catalog.ts data/catalog/tv.json   # specific files
 *
 * Exits 1 when any row is invalid or a file can't be parsed.
 */
import { formatReport } from "../lib/catalog/validate";
import { loadCatalog } from "./catalog-files";

const args = process.argv.slice(2);
const verbose = args.includes("--verbose") || args.includes("-v");
const json = args.includes("--json");
const paths = args.filter((a) => !a.startsWith("-"));

const prepared = await loadCatalog(paths);

if (json) {
  console.log(JSON.stringify({ files: prepared.files, duplicates: prepared.duplicates }, null, 2));
} else {
  console.log(formatReport(prepared, { verbose }));
}

const failed = prepared.files.some((f) => f.fatal !== null || f.invalid > 0);
process.exit(failed ? 1 : 0);
