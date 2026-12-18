// Catalog source -> release. Plain Node, no dependencies.
// Source lives in catalog/ (entries, shared, images); see catalog/README.md.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { fileURLToPath } from "node:url";

export const repoRoot = resolve(fileURLToPath(new URL("../..", import.meta.url)));
export const catalogRoot = join(repoRoot, "catalog");

export const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

// ---- taxonomy ---------------------------------------------------------------

export const categories = [
  "melee_weapon", "ranged_weapon", "armor", "artifact", "talisman", "enchantment",
  "gear_effect", "status", "mob", "location", "pet", "cape",
];
export const typesByCategory = {
  melee_weapon: ["axes", "daggers", "hammers", "spears", "staves", "swords", "other"],
  ranged_weapon: ["bows", "crossbows", "other"],
  armor: ["head", "torso", "legs", "feet"],
  gear_effect: ["defense", "attack", "utility"],
};
export const validType = (category, type) =>
  categories.includes(category) &&
  (typesByCategory[category] ? typesByCategory[category].includes(type) : type === category);

// ---- images -----------------------------------------------------------------

const contentTypes = new Map([
  ["png", "image/png"], ["jpg", "image/jpeg"], ["webp", "image/webp"],
  ["gif", "image/gif"], ["svg", "image/svg+xml"], ["avif", "image/avif"],
]);
const extensions = new Map([...contentTypes].map(([ext, type]) => [type, ext]));

export function contentImagePath(bytes, contentType) {
  const extension = extensions.get(contentType);
  if (!extension || !bytes?.length) throw new Error("Unsupported image type or empty image");
  return `images/${sha256(bytes)}.${extension}`;
}

// ---- source loading ---------------------------------------------------------

const slugPattern = /^[a-z0-9_]+(?:-[a-z0-9]+)*$/;
const isRef = (value) =>
  value && typeof value === "object" && !Array.isArray(value) &&
  typeof value.$shared === "string" && Object.keys(value).length === 1;

function readJson(path, errors) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    errors.push(`${path.slice(repoRoot.length + 1)}: not valid JSON (${error.message})`);
    return undefined;
  }
}

/**
 * Read catalog/ and return the complete records exactly as they are published,
 * plus every problem found. Never throws for content problems.
 */
export function loadSource(root = catalogRoot) {
  const errors = [];
  const rel = (path) => path.slice(repoRoot.length + 1);

  // Shared blocks: catalog/shared/<name>.json, referenced as {"$shared": "<name>"}.
  const sharedDir = join(root, "shared");
  const sharedRaw = new Map();
  for (const file of existsSync(sharedDir) ? readdirSync(sharedDir).sort() : []) {
    if (!file.endsWith(".json")) { errors.push(`${rel(join(sharedDir, file))}: only .json files belong in shared/`); continue; }
    const value = readJson(join(sharedDir, file), errors);
    if (value !== undefined) sharedRaw.set(file.slice(0, -5), value);
  }
  const sharedUsed = new Set(), sharedResolved = new Map();
  function expand(value, where, stack = []) {
    if (!value || typeof value !== "object") return value;
    if (isRef(value)) {
      const name = value.$shared;
      if (!sharedRaw.has(name)) { errors.push(`${where}: refers to shared block "${name}", but catalog/shared/${name}.json does not exist`); return null; }
      if (stack.includes(name)) { errors.push(`${where}: shared block "${name}" refers to itself`); return null; }
      sharedUsed.add(name);
      if (!sharedResolved.has(name)) sharedResolved.set(name, expand(sharedRaw.get(name), `catalog/shared/${name}.json`, [...stack, name]));
      return sharedResolved.get(name);
    }
    if (Array.isArray(value)) return value.map((child) => expand(child, where, stack));
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, expand(child, where, stack)]));
  }

  // Images: catalog/images/<file>, referenced as "images/<file>".
  const imageDir = join(root, "images");
  const images = new Map(); // source reference -> { path, sharedPath, bytes, contentType }
  for (const file of existsSync(imageDir) ? readdirSync(imageDir).sort() : []) {
    if (file.startsWith(".")) continue;
    const contentType = contentTypes.get(file.split(".").pop().toLowerCase());
    const bytes = readFileSync(join(imageDir, file));
    if (!contentType || !bytes.length) { errors.push(`catalog/images/${file}: must be a non-empty png, jpg, webp, gif, svg or avif image`); continue; }
    const path = contentImagePath(bytes, contentType);
    images.set(`images/${file}`, { path, sharedPath: path, bytes, contentType });
  }
  const imagesUsed = new Set();
  const publishedImage = (reference, where) => {
    if (reference == null) return reference;
    if (typeof reference !== "string" || !images.has(reference)) {
      errors.push(`${where}: image "${reference}" is not a file in catalog/images/ (write it as "images/<file name>")`);
      return null;
    }
    imagesUsed.add(reference);
    return `../../${images.get(reference).path}`;
  };

  // Entries: catalog/entries/<category>/<slug>.json.
  const entriesDir = join(root, "entries");
  const catalog = [];
  for (const category of existsSync(entriesDir) ? readdirSync(entriesDir).sort() : []) {
    if (category.startsWith(".")) continue;
    if (!categories.includes(category)) { errors.push(`catalog/entries/${category}: not a known category (${categories.join(", ")})`); continue; }
    for (const file of readdirSync(join(entriesDir, category)).sort()) {
      if (file.startsWith(".")) continue;
      const where = `catalog/entries/${category}/${file}`;
      if (!file.endsWith(".json")) { errors.push(`${where}: only .json files belong here`); continue; }
      const raw = readJson(join(entriesDir, category, file), errors);
      if (raw === undefined) continue;
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) { errors.push(`${where}: must contain one JSON object`); continue; }
      if (raw.slug !== file.slice(0, -5)) errors.push(`${where}: the file name must be the slug ("${raw.slug}.json")`);
      if (raw.category !== category) errors.push(`${where}: category "${raw.category}" does not match its folder "${category}"`);
      const item = expand(raw, where);
      item.image = publishedImage(item.image, where);
      if (item.artwork && typeof item.artwork === "object" && !Array.isArray(item.artwork)) {
        item.artwork = Object.fromEntries(Object.entries(item.artwork).map(([key, value]) => [key, publishedImage(value, where)]));
      }
      catalog.push({ where, item });
    }
  }
  // Stable, locale-independent publication order.
  catalog.sort((a, b) => a.item.slug?.localeCompare?.(b.item.slug, "en") ?? 0);

  for (const name of sharedRaw.keys()) if (!sharedUsed.has(name)) errors.push(`catalog/shared/${name}.json: not used by any entry; delete it or reference it`);
  for (const reference of images.keys()) if (!imagesUsed.has(reference)) errors.push(`catalog/${reference}: not used by any entry; delete it or reference it`);

  errors.push(...validateEntries(catalog));
  return {
    catalog: catalog.map(({ item }) => item),
    images: [...new Map([...images.values()].map((image) => [image.path, image])).values()].sort((a, b) => (a.path < b.path ? -1 : 1)),
    errors,
  };
}

// ---- validation -------------------------------------------------------------

const normalizeName = (value) => String(value ?? "").normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const isUrl = (value) => { try { return ["http:", "https:"].includes(new URL(value).protocol); } catch { return false; } };
const enchantmentTargets = ["melee_weapon", "ranged_weapon", "armor"];
function walk(value, visit) {
  if (!value || typeof value !== "object") return;
  visit(value);
  for (const child of Object.values(value)) walk(child, visit);
}

export function validateEntries(entries) {
  const errors = [], slugs = new Set(), identities = new Map();
  const known = new Set(entries.map(({ item }) => item.slug));
  for (const { where, item: row } of entries) {
    const fail = (message) => errors.push(`${where}: ${message}`);
    if (typeof row.slug !== "string" || !slugPattern.test(row.slug)) fail(`slug "${row.slug}" must be lowercase letters, digits and hyphens`);
    if (slugs.has(row.slug)) fail(`slug "${row.slug}" is used by more than one entry`);
    slugs.add(row.slug);
    if (typeof row.variation !== "string" || !row.variation.trim()) fail(`"variation" (the display name) is required`);
    if (!validType(row.category, row.type)) {
      const allowed = typesByCategory[row.category] ?? [row.category];
      fail(`type "${row.type}" is not allowed for category "${row.category}" (allowed: ${allowed.join(", ")})`);
    }
    const identity = `${row.category}:${normalizeName(row.variation)}`;
    if (identities.has(identity)) fail(`has the same name and category as ${identities.get(identity)}`);
    identities.set(identity, where);
    if (!isUrl(row.source_url)) fail(`"source_url" must be an http(s) link to where the information comes from`);
    if (!row.image) fail(`"image" is required`);
    if (row.description != null && (typeof row.description !== "string" || !row.description.trim())) fail(`"description" must be non-empty text or removed`);
    if (row.applicable_categories != null) {
      const targets = row.applicable_categories;
      if (!["enchantment", "gear_effect"].includes(row.category) || !Array.isArray(targets) || !targets.length ||
        new Set(targets).size !== targets.length || targets.some((value) => !enchantmentTargets.includes(value)))
        fail(`"applicable_categories" is only for enchantments and gear effects and may list: ${enchantmentTargets.join(", ")}`);
    }
    if (row.tier_effects != null) {
      const tiers = row.tier_effects;
      if (row.category !== "enchantment" || typeof tiers !== "object" || Array.isArray(tiers) || !Object.keys(tiers).length ||
        Object.entries(tiers).some(([tier, text]) => !["1", "2", "3", "unique"].includes(tier) || (text !== null && (typeof text !== "string" || !text.trim()))))
        fail(`"tier_effects" is only for enchantments, with keys 1, 2, 3 or unique`);
    }
    for (const field of ["game_data", "artwork", "provenance"]) {
      if (row[field] != null && (typeof row[field] !== "object" || Array.isArray(row[field]))) fail(`"${field}" must be an object`);
    }
    const data = row.game_data;
    if (data != null && (data.schema_version !== 1 || !["available", "upcoming", "provisional"].includes(data.availability) || typeof data.kind !== "string"))
      fail(`"game_data" needs schema_version 1, availability (available, upcoming or provisional) and kind`);
    if (data?.melee?.combo != null && (!Array.isArray(data.melee.combo) ||
      data.melee.combo.some((attack) => attack.hit_count != null && (!Number.isSafeInteger(attack.hit_count) || attack.hit_count < 1))))
      fail(`melee combo hit counts must be whole numbers of 1 or more`);
    walk(data, (value) => {
      if (value.catalog_slug && !known.has(value.catalog_slug)) fail(`links to "${value.catalog_slug}", which is not an entry in the catalog`);
      if (value.artwork_key && !row.artwork?.[value.artwork_key]) fail(`uses artwork_key "${value.artwork_key}", which is missing from this entry's "artwork"`);
    });
  }
  if (!entries.length) errors.push("catalog/entries: the catalog is empty");
  return errors;
}

// ---- release format (must stay byte-compatible with published releases) ------

// Explicit core contract: enrichment must not silently inflate the startup index.
export const coreFields = new Set(`rollable_effects enchantment_options schema_version availability slug name kind lane description unique rarities archetype weight element slot set baseSet family effects melee ranged artifact levels summons base uniqueVariant sources pair summary category slots tiers book gear carriers mobKind fights minions summonedBy health speed poise souls attacks resist forms baseMob areas drops affixes level subAreas mobs minibosses arena loot`.split(" "));
export const shardFormat = "catalog-index-v1";

export function shardCatalog(catalog) {
  const details = new Map(), slugs = new Set();
  const index = catalog.map((item) => {
    if (typeof item.slug !== "string" || !item.slug || slugs.has(item.slug)) throw new Error("Invalid or duplicate catalog shard identity");
    slugs.add(item.slug);
    // Slugs are identities, not filesystem paths.
    const path = `details/${Buffer.from(item.slug).toString("hex")}.json`;
    details.set(path, item);
    const { slug, category, type, variation, image, description, applicable_categories, tier_effects } = item;
    const gameData = item.game_data ? Object.fromEntries(Object.entries(item.game_data).filter(([key]) => coreFields.has(key))) : null;
    const artworkKeys = new Set();
    walk(gameData, (value) => { if (typeof value.artwork_key === "string") artworkKeys.add(value.artwork_key); });
    const artwork = Object.fromEntries([...artworkKeys].map((key) => {
      if (!item.artwork?.[key]) throw new Error(`Missing core artwork mapping for ${item.slug}`);
      return [key, item.artwork[key]];
    }));
    return {
      slug, category, type, variation, image,
      ...(description != null ? { description } : {}),
      ...(applicable_categories != null ? { applicable_categories } : {}),
      ...(tier_effects != null ? { tier_effects } : {}),
      ...(artworkKeys.size ? { artwork } : {}),
      detail_path: path,
      ...(gameData ? { game_data: gameData } : {}),
    };
  });
  return { index, details };
}

const safePath = (path) => typeof path === "string" && /^[a-zA-Z0-9._/-]+$/.test(path) && !path.startsWith("/") && path.split("/").every((part) => part && part !== "." && part !== "..");

// Hash the exact bytes of every release object, so any change is a new version.
export function releaseVersion(objects) {
  const hash = createHash("sha256").update(shardFormat).update("\0shared-images-v1\0"), seen = new Set();
  for (const { path, bytes } of [...objects].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))) {
    if (!safePath(path) || seen.has(path)) throw new Error("Invalid or duplicate release object path");
    seen.add(path);
    hash.update(path).update("\0").update(String(bytes.length)).update("\0").update(sha256(bytes));
  }
  return hash.digest("hex").slice(0, 16);
}

/** Build every release object in memory from validated source records. */
export function buildRelease({ catalog, images }) {
  const shards = shardCatalog(catalog);
  const json = (value) => Buffer.from(JSON.stringify(value));
  const objects = [
    { path: "catalog.json", bytes: json(catalog), contentType: "application/json" },
    { path: "catalog-index.json", bytes: json(shards.index), contentType: "application/json" },
    ...[...shards.details].map(([path, item]) => ({ path, bytes: json(item), contentType: "application/json" })),
    ...images,
  ];
  const version = releaseVersion(objects);
  const latest = { catalogVersion: version, manifest: `releases/${version}/manifest.json`, catalogIndex: `releases/${version}/catalog-index.json` };
  const manifest = {
    schemaVersion: 2, imageStorage: "shared", catalogVersion: version,
    counts: { entries: catalog.length, images: images.length, details: shards.details.size },
    files: objects.map(({ path, sharedPath, bytes, contentType }) => ({ path, ...(sharedPath ? { sharedPath } : {}), sha256: sha256(bytes), bytes: bytes.length, contentType })),
  };
  return { version, latest, manifest, objects };
}

/** Independent re-check of a finished release, used before writing and before publishing. */
export function validateRelease({ latest, manifest, readFile }) {
  const version = latest.catalogVersion;
  if (!/^[0-9a-f]{16}$/.test(version) || latest.manifest !== `releases/${version}/manifest.json` || latest.catalogIndex !== `releases/${version}/catalog-index.json`) throw new Error("Invalid release pointer");
  if (manifest.schemaVersion !== 2 || manifest.catalogVersion !== version || manifest.imageStorage !== "shared" || !Array.isArray(manifest.files)) throw new Error("Manifest does not match release pointer");
  const files = new Map(), objects = [];
  for (const file of manifest.files) {
    if (!safePath(file.path) || files.has(file.path) || !Number.isSafeInteger(file.bytes) || file.bytes < 1 || !/^[0-9a-f]{64}$/.test(file.sha256)) throw new Error("Invalid manifest file");
    const image = file.contentType?.startsWith("image/");
    if (image && !file.sharedPath) throw new Error("Images require a content-addressed path");
    const bytes = readFile(file.path);
    if (bytes.length !== file.bytes || sha256(bytes) !== file.sha256) throw new Error(`Release hash/size mismatch: ${file.path}`);
    if (file.sharedPath != null && (file.sharedPath !== file.path || file.path !== contentImagePath(bytes, file.contentType))) throw new Error("Invalid content-addressed image");
    files.set(file.path, file); objects.push({ path: file.path, bytes });
  }
  const json = (path) => {
    if (files.get(path)?.contentType !== "application/json") throw new Error(`Missing JSON release file: ${path}`);
    return JSON.parse(readFile(path));
  };
  const catalog = json("catalog.json"), index = json("catalog-index.json");
  if (!Array.isArray(catalog) || !Array.isArray(index) || !catalog.length) throw new Error("Invalid catalog/index");
  const expected = shardCatalog(catalog);
  if (!isDeepStrictEqual(index, expected.index)) throw new Error("Index differs from the compact core contract");
  for (const [path, item] of expected.details) if (!isDeepStrictEqual(json(path), item)) throw new Error(`Detail shard differs from catalog record: ${path}`);
  const detailFiles = [...files.keys()].filter((path) => path.startsWith("details/"));
  const imageFiles = [...files.keys()].filter((path) => path.startsWith("images/"));
  if (detailFiles.length !== catalog.length || detailFiles.some((path) => !expected.details.has(path))) throw new Error("Detail shard count or identity mismatch");
  if (manifest.counts?.entries !== catalog.length || manifest.counts?.images !== imageFiles.length || manifest.counts?.details !== catalog.length) throw new Error("Manifest counts differ from release");
  if (files.size !== 2 + detailFiles.length + imageFiles.length) throw new Error("Unexpected release files");
  const identities = new Set(catalog.map((item) => item.slug));
  for (const item of catalog) {
    for (const path of [item.image, ...Object.values(item.artwork || {})].filter(Boolean)) {
      if (typeof path !== "string" || !path.startsWith("../../images/") || files.get(path.slice(6))?.sharedPath !== path.slice(6)) throw new Error(`Unlisted artwork image in ${item.slug}`);
    }
    walk(item.game_data, (value) => { if (value.catalog_slug && !identities.has(value.catalog_slug)) throw new Error(`Missing relationship in ${item.slug}`); });
  }
  if (releaseVersion(objects) !== version) throw new Error("Release version does not cover exact object bytes");
  return { entries: catalog.length, details: detailFiles.length, images: imageFiles.length, indexBytes: files.get("catalog-index.json").bytes };
}

/** Storage keys for a release: JSON under releases/<version>/, images shared at the root. */
export function publicationObjects(manifest) {
  return manifest.files.map((file) => ({ ...file, key: file.contentType?.startsWith("image/") ? file.sharedPath : `releases/${manifest.catalogVersion}/${file.path}` }));
}
