// Publish the catalog in this checkout to the CDN bucket. Run by the
// "Publish catalog" GitHub workflow, started manually by the maintainer.
//   node tools/catalog/publish.mjs --dry-run   show what would be published, change nothing
//   node tools/catalog/publish.mjs             upload, verify every object, then move the pointer
// Needs CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN (R2 write) and CATALOG_BUCKET.
import { buildRelease, loadSource, publicationObjects, validateRelease } from "./lib.mjs";
import { publishObjects, r2Client } from "./r2.mjs";

const dryRun = process.argv.includes("--dry-run");
const publicBase = (process.env.CATALOG_PUBLIC_URL || "https://cdn.mddex.net/").replace(/\/?$/, "/");

const source = loadSource();
if (source.errors.length) {
  console.error(`Not publishing: the catalog has ${source.errors.length} problem(s). Run npm run catalog:check.`);
  process.exit(1);
}
const release = buildRelease(source);
const local = new Map(release.objects.map((object) => [object.path, object.bytes]));
validateRelease({ latest: release.latest, manifest: release.manifest, readFile: (path) => local.get(path) });
const pretty = (value) => Buffer.from(JSON.stringify(value, null, 2) + "\n");
const manifestBytes = pretty(release.manifest), latestBytes = pretty(release.latest);
const objects = [
  ...publicationObjects(release.manifest).map((file) => ({ key: file.key, contentType: file.contentType, bytes: local.get(file.path) })),
  { key: release.latest.manifest, contentType: "application/json", bytes: manifestBytes },
];

// What is live now, read from the public CDN (no credentials needed).
async function liveIndex() {
  try {
    const latest = await (await fetch(new URL("latest.json", publicBase), { cache: "no-store" })).json();
    const index = await (await fetch(new URL(latest.catalogIndex, publicBase))).json();
    return { version: latest.catalogVersion, index };
  } catch {
    return null;
  }
}
const live = await liveIndex();
const index = JSON.parse(local.get("catalog-index.json"));
if (!live) console.log("Could not read the live catalog; skipping the change summary.");
else if (live.version === release.version) {
  console.log(`Nothing to publish: the live catalog is already version ${release.version}.`);
  if (!process.argv.includes("--verify-live")) process.exit(0);
}
else {
  const before = new Map(live.index.map((item) => [item.slug, JSON.stringify(item)]));
  const after = new Map(index.map((item) => [item.slug, JSON.stringify(item)]));
  const added = [...after.keys()].filter((slug) => !before.has(slug));
  const removed = [...before.keys()].filter((slug) => !after.has(slug));
  const changed = [...after.keys()].filter((slug) => before.has(slug) && before.get(slug) !== after.get(slug));
  const list = (label, slugs) => console.log(`${label}: ${slugs.length}${slugs.length ? ` (${slugs.slice(0, 20).join(", ")}${slugs.length > 20 ? ", ..." : ""})` : ""}`);
  console.log(`Live ${live.version} -> new ${release.version}`);
  list("Added", added); list("Removed", removed); list("Changed in the index", changed);
  console.log("Detail-only changes (quests, maps, sources) are not listed here.");
}
console.log(`${dryRun ? "Dry run: would publish" : "Publishing"} ${objects.length} objects, ${objects.reduce((sum, object) => sum + object.bytes.length, 0)} bytes.`);
if (dryRun) process.exit(0);

const client = r2Client({ accountId: process.env.CLOUDFLARE_ACCOUNT_ID, bucket: process.env.CATALOG_BUCKET, token: process.env.CLOUDFLARE_API_TOKEN });
await publishObjects({ client, objects, prefixes: ["images/", `releases/${release.version}/`], latestBytes });
console.log(`Published catalog version ${release.version}.`);
