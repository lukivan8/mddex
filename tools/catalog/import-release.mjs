// One-time/owner tool: turn a published release directory into catalog/ source files.
// Usage: node tools/catalog/import-release.mjs <path to releases/<version>>
// Large blocks repeated across entries become catalog/shared/<name>.json.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { catalogRoot, sha256 } from "./lib.mjs";

const release = process.argv[2];
if (!release) throw new Error("Pass the release directory");
const catalog = JSON.parse(readFileSync(join(release, "catalog.json"), "utf8"));
const MIN = 1024;
const key = (value) => sha256(JSON.stringify(value));
const big = (value) => value && typeof value === "object" && JSON.stringify(value).length >= MIN;

// Count identical large values at game_data.<key> and game_data.<key>.<child>.
const uses = new Map(); // hash -> { base, value, categories:Set, count }
const note = (base, value, category) => {
  if (!big(value)) return;
  const hash = key(value), seen = uses.get(hash) ?? { base, value, categories: new Set(), count: 0 };
  seen.count++; seen.categories.add(category); uses.set(hash, seen);
};
for (const item of catalog) for (const [name, value] of Object.entries(item.game_data ?? {})) {
  note(name, value, item.category);
  if (value && typeof value === "object" && !Array.isArray(value)) for (const [child, inner] of Object.entries(value)) note(`${name}.${child}`, inner, item.category);
}
// Name shared blocks: plain when unique for its field, else by category, else by hash.
const byBase = new Map();
for (const [hash, use] of uses) if (use.count >= 2) byBase.set(use.base, [...(byBase.get(use.base) ?? []), hash]);
const names = new Map();
for (const [base, hashes] of byBase) {
  const taken = new Set();
  for (const hash of hashes) {
    const use = uses.get(hash);
    let name = hashes.length === 1 ? base : use.categories.size === 1 ? `${base}.${[...use.categories][0]}` : null;
    if (!name || taken.has(name)) name = `${base}.${hash.slice(0, 8)}`;
    taken.add(name); names.set(hash, name);
  }
}
const shared = new Map();
function share(value) {
  if (!big(value)) return null;
  const name = names.get(key(value));
  if (!name) return null;
  if (!shared.has(name)) { shared.set(name, null); shared.set(name, children(value)); }
  return { $shared: name };
}
function children(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([child, inner]) => [child, share(inner) ?? inner]));
}
const write = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + "\n");
for (const dir of ["entries", "shared", "images"]) { rmSync(join(catalogRoot, dir), { recursive: true, force: true }); mkdirSync(join(catalogRoot, dir), { recursive: true }); }
const source = (path) => (path == null ? path : path.replace(/^\.\.\/\.\.\//, ""));
for (const item of catalog) {
  const entry = { ...item, image: source(item.image) };
  if (item.artwork) entry.artwork = Object.fromEntries(Object.entries(item.artwork).map(([name, path]) => [name, source(path)]));
  if (item.game_data) entry.game_data = Object.fromEntries(Object.entries(item.game_data).map(([name, value]) => [name, share(value) ?? children(value)]));
  mkdirSync(join(catalogRoot, "entries", item.category), { recursive: true });
  write(join(catalogRoot, "entries", item.category, `${item.slug}.json`), entry);
}
for (const [name, value] of shared) write(join(catalogRoot, "shared", `${name}.json`), value);
for (const file of readdirSync(join(release, "images"))) copyFileSync(join(release, "images", file), join(catalogRoot, "images", file));
console.log(`Imported ${catalog.length} entries, ${shared.size} shared blocks and ${readdirSync(join(catalogRoot, "images")).length} images`);
