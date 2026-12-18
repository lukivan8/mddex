// Check the catalog source and build a local release.
//   node tools/catalog/build.mjs --check   validate only, write nothing
//   node tools/catalog/build.mjs           validate and write .catalog/
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildRelease, loadSource, repoRoot, validateRelease } from "./lib.mjs";

export const outputRoot = join(repoRoot, ".catalog");

/** Returns { ok, errors, version, summary }. Writes the release unless checkOnly. */
export function buildCatalog({ checkOnly = false } = {}) {
  const source = loadSource();
  if (source.errors.length) return { ok: false, errors: source.errors };
  let release, summary;
  try {
    release = buildRelease(source);
    const bytes = new Map(release.objects.map((object) => [object.path, object.bytes]));
    summary = validateRelease({ latest: release.latest, manifest: release.manifest, readFile: (path) => bytes.get(path) });
  } catch (error) {
    return { ok: false, errors: [`The catalog could not be assembled: ${error.message}`] };
  }
  if (!checkOnly) {
    // Same layout as the CDN: JSON under releases/<version>/, images shared at the root.
    const releaseDir = join(outputRoot, "releases", release.version);
    rmSync(join(outputRoot, "releases"), { recursive: true, force: true });
    const write = (path, bytes) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, bytes); };
    for (const object of release.objects) write(object.sharedPath ? join(outputRoot, object.sharedPath) : join(releaseDir, object.path), object.bytes);
    const pretty = (value) => JSON.stringify(value, null, 2) + "\n";
    write(join(releaseDir, "manifest.json"), pretty(release.manifest));
    write(join(outputRoot, "latest.json"), pretty(release.latest));
  }
  return { ok: true, errors: [], version: release.version, summary };
}

export function report(result) {
  if (result.ok) {
    console.log(`Catalog OK: ${result.summary.entries} entries, ${result.summary.images} images, version ${result.version}`);
    return;
  }
  console.error(`Catalog has ${result.errors.length} problem${result.errors.length === 1 ? "" : "s"}:`);
  for (const error of result.errors.slice(0, 50)) console.error(`  - ${error}`);
  if (result.errors.length > 50) console.error(`  ... and ${result.errors.length - 50} more`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = buildCatalog({ checkOnly: process.argv.includes("--check") });
  report(result);
  process.exitCode = result.ok ? 0 : 1;
}
