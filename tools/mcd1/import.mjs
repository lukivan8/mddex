// Prototype import of Minecraft Dungeons (the first game) from minecraft.wiki.
// Rewrites src/features/mcd1/mcd1.catalog.json and the artwork in public/mcd1/.
//   node tools/mcd1/import.mjs
// Items are every page in the wiki's item category that players can equip. Text and
// numbers come from the wiki (CC BY-NC-SA 3.0); every entry keeps a link to the page it came from.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { EFFECTS } from "./effects.mjs";
import { keepNumbers } from "./numbers.mjs";
import { chunks, fail, fileName, headers, infobox, pages, pageUrl, plain, query, slugify } from "./wiki.mjs";

const root = join(import.meta.dirname, "../..");
const imageDir = join(root, "public/mcd1");

// Pages in the wiki's item category that players cannot equip.
const SKIP = new Set(["Scroll (item)", "Totem of Soul Protection", "Soul Mage Robes", "Ender Armor"]);

/** Rows of one enchantment table on Dungeons:Enchantment. */
function enchantmentRows(text, heading, slot) {
  const from = text.search(new RegExp(`^===\\s*${heading}\\s*===`, "m"));
  const table = text.slice(text.indexOf("{|", from), text.indexOf("\n|}", from));
  return table.split(/\n\|-[^\n]*/).flatMap((row) => {
    if (!/^\s*\|\s*\[\[File:/.test(row)) return [];
    const cells = row.trim().replace(/^\|/, "").split(/\n\s*[|!]/).map((cell) => cell.replace(/^\s*style="[^"]*"\s*\|/, "").trim());
    const name = plain(cells[1] ?? "");
    if (cells.length !== 12) { console.warn(`! ${slot}/${name}: ${cells.length} cells, skipped`); return []; }
    const rarity = plain(cells[11]).toLowerCase();
    if (!["common", "powerful"].includes(rarity)) fail(`${slot}/${name}: cost "${cells[11]}"`);
    if (!/[✔✖]/.test(cells[8])) console.warn(`! ${slot}/${name}: the wiki does not say whether it repeats ("${cells[8]}"); treated as no`);
    return [{
      slug: slugify(name), name, slot, file: fileName(cells[0]), powerful: rarity === "powerful",
      description: plain(cells[2]), tierText: plain(cells[3]), tiers: cells.slice(4, 7).map(plain),
      stackable: cells[8].includes("✔"), source_url: pageUrl(name),
    }];
  });
}

// Listed under "Soul enchantments" on Dungeons:Enchantment, for pages whose infobox leaves the field out.
const SOUL = new Set(["Anima Conduit", "Enigma Resonator", "Soul Siphon", "Soul Speed"]);
const enchantmentPage = (await pages(["Enchantment"])).get("Enchantment");
const enchantments = [["Melee", "melee"], ["Ranged", "ranged"], ["Armor", "armor"]].flatMap(([heading, slot]) => enchantmentRows(enchantmentPage, heading, slot));
const effects = new Map(Object.entries(EFFECTS));
for (const entry of enchantments) {
  const [text, tiers] = [EFFECTS[entry.slug] ?? entry.tierText].flat();
  Object.assign(entry, { tierText: text, tiers: tiers ?? entry.tiers });
  effects.delete(entry.slug);
}
if (effects.size) fail(`effects.mjs names unknown enchantments: ${[...effects.keys()]}`);
// Opened to ranged weapons in 1.10.2.0; their own pages and the history on Dungeons:Enchantment say so,
// but its "Ranged" table still leaves them out. Same tiers as on melee weapons.
for (const slug of ["exploding", "looting", "weakening"]) {
  if (enchantments.some((entry) => entry.slot === "ranged" && entry.slug === slug)) continue;
  const melee = enchantments.find((entry) => entry.slot === "melee" && entry.slug === slug) ?? fail(`${slug} is missing`);
  enchantments.splice(enchantments.findIndex(({ slot }) => slot === "armor"), 0, { ...melee, slot: "ranged" });
}
const enchantmentPages = await pages([...new Set(enchantments.map(({ name }) => name))]);
for (const entry of enchantments) {
  const soul = plain(infobox(enchantmentPages.get(entry.name), entry.name).soulgear ?? "");
  entry.soul = /^yes/i.test(soul) || SOUL.has(entry.name);
  if (entry.soul !== SOUL.has(entry.name)) console.warn(`! ${entry.name}: soul gear "${soul}" disagrees with the enchantment list`);
}

// How damage, healing and health grow with item power. The game shows no formula; this one is
// fitted to the wiki's tables and to three items at power 263 shown in the game's own inventory
// (https://www.youtube.com/watch?v=xwu7Ofu8QtY, 3:10-6:00).
// Keep in step with mcd1PowerCurve in src/features/mcd1/mcd1.power.ts.
const curve = (power) => 1.4695 * 1.0412 ** power - 0.5301;
const round = (value, digits = 1) => Number(value.toFixed(digits));
const median = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
const numbers = (text) => (text.replace(/,/g, "").replace(/×\s*\d+/g, "").match(/\d+(?:\.\d+)?/g) ?? []).map(Number);

/** What item power changes, from the tables on the item's page. Values are for power 1. */
function powerScale(name, text, slot) {
  if (slot === "armor") return undefined; // Every armor has the same health.
  const tables = [...text.matchAll(/\{\|[\s\S]*?\n\|\}/g)].map(([table]) => ({
    head: table.split("\n").filter((line) => line.startsWith("!")).join(" "),
    rows: table.split(/\n\|-[^\n]*\n/).slice(1).map((row) => row.replace(/\n\|\}$/, "").split(/\n\|(?!\})|\|\||^\|/).map(plain).filter(Boolean)),
  }));
  const measured = tables.filter(({ head }) => /Power/.test(head)).flatMap(({ head, rows }) =>
    rows.filter(([power]) => /^\d+$/.test(power)).map(([power, ...cells]) => ({ head, power: Number(power), text: cells.join(" "), values: numbers(cells.join(" ")) })))
    .filter(({ values }) => values.length);
  if (measured.length && /duration/i.test(measured[0].head)) {
    if (measured.length < 2) return undefined;
    const mean = (list) => list.reduce((sum, value) => sum + value, 0) / list.length;
    const x = mean(measured.map(({ power }) => power)), y = mean(measured.map(({ values }) => values[0]));
    const perLevel = mean(measured.map(({ power, values }) => (power - x) * (values[0] - y))) / mean(measured.map(({ power }) => (power - x) ** 2));
    return { kind: "duration", base: round(y - perLevel * x, 2), perLevel: round(perLevel, 4) };
  }
  const at = ({ power, values }) => [Math.min(...values) / curve(power), Math.max(...values) / curve(power)];
  // Low levels are rounded hard in game.
  const usable = measured.filter(({ power }) => power <= 130);
  const rows = usable.some(({ power }) => power >= 40) ? usable.filter(({ power }) => power >= 40) : usable;
  let table;
  if (rows.length) {
    const all = rows.map(at), min = median(all.map(([low]) => low)), max = median(all.map(([, high]) => high));
    if (all.filter(([low, high]) => Math.abs(low / min - 1) < 0.12 && Math.abs(high / max - 1) < 0.12).length / all.length >= 0.7) {
      const times = Number(rows[0].text.match(/×\s*(\d+)/)?.[1] ?? 1);
      table = { kind: /heal/i.test(rows[0].head) ? "healing" : "damage", min: round(min), max: round(max), ...(times > 1 ? { times } : {}) };
    } else console.warn(`! ${name}: damage by power does not follow the common curve, left out`);
  }
  // The "Base damage" of each hit is five times the damage at power 1.
  const values = tables.filter(({ head }) => /Base damage/i.test(head)).flatMap(({ rows: list }) => list.flatMap((cells) => numbers(cells[1] ?? "").slice(0, 1)));
  const hits = values.length ? { kind: "damage", min: round(Math.min(...values) / 5), max: round(Math.max(...values) / 5) } : undefined;
  if (!hits || !table) return hits ?? table;
  // The tables stop near power 110 and are older than the rebalance of some weapons, so the hits
  // win, unless a number from high power, where it exists, agrees with the table instead.
  const newer = measured.filter(({ power }) => power > 130).map((row) => at(row)[0]);
  const near = (scale) => newer.filter((value) => Math.abs(value / scale.min - 1) < 0.1).length;
  return near(table) > near(hits) ? { ...table, measured: true } : hits;
}

const slots = { "Melee Weapon": "melee", "Ranged Weapon": "ranged", Armor: "armor", Artifact: "artifact" };
const itemNames = [];
for (let next = {}; next; ) {
  const answer = await query({ action: "query", list: "categorymembers", cmtitle: "Category:Minecraft Dungeons items", cmlimit: "500", cmtype: "page", ...next });
  itemNames.push(...answer.query.categorymembers.flatMap(({ title }) => title.startsWith("Dungeons:") ? [title.slice(9)] : []));
  next = answer.continue;
}
const itemPages = await pages(itemNames.filter((name) => !SKIP.has(name)));
const boxes = new Map([...itemPages].flatMap(([name, text]) =>
  text.includes("{{Infobox Dungeons item") && !/\{\{scrapped/i.test(text) ? [[name, infobox(text, name)]] : []));
const isUnique = (box) => /unique/i.test(box.rarity ?? "");
const kinds = { regular: "regular", unique: "unique", soul: "soul", cooldown: "cooldown" };
const items = [...boxes].map(([name, box]) => {
  const slot = slots[plain(box.type ?? "").replace(/\b\w/g, (c) => c.toUpperCase())] ?? fail(`${name}: type "${box.type}"`);
  const builtIn = [...new Set([box.enchantment, box.enchantment2].flatMap((value) => plain(value ?? "").split(/\n|,/)).map(slugify).filter((slug) => slug && slug !== "none"))];
  const related = [1, 2, 3, 4].map((index) => plain(box[index > 1 ? `variant${index}` : "variant"] ?? ""));
  const base = isUnique(box) ? related.find((other) => boxes.has(other) && !isUnique(boxes.get(other))) : name;
  if (!base && slot !== "artifact") console.warn(`! ${name}: no base item`);
  const soulText = box.soulenchantments ?? "";
  if (slot !== "artifact" && /''Does'' accept/i.test(soulText) === /''Does not'' accept/i.test(soulText)) console.warn(`! ${name}: soul enchantments "${plain(soulText).replaceAll("\n", " ")}"`);
  const property = box.property ?? "";
  const properties = property.split(/(?=\{\{DuMiscSprite\|\w+ Bullet\}\})/).flatMap((part) => {
    const text = plain(part).replaceAll("\n", " ").replace(/ ?(Special|Seasonal) event item$/i, "");
    return text ? [{ kind: kinds[part.match(/^\{\{DuMiscSprite\|(\w+)/)?.[1].toLowerCase()] ?? "regular", text }] : [];
  });
  // Without a picture in the infobox, the icon follows the wiki's usual file name.
  const file = fileName(box.image) ?? fileName(box.image2) ?? fileName(box.image1) ?? `${name} (MCD).png`;
  const stats = [box.stat1, box.stat2, box.stat3].map(Number);
  const power = powerScale(name, itemPages.get(name), slot);
  return {
    slug: slugify(name), name, slot, family: base ?? name, ...(power ? { power } : {}),
    file, unique: isUnique(box), event: /Seasonal Trial/.test(property), soul: /''Does'' accept/i.test(soulText),
    ...(box.stat && stats.every(Number.isFinite) ? { stats } : {}),
    description: plain(box.description ?? "").replaceAll("\n", " "), properties, builtIn, source_url: pageUrl(name),
  };
}).sort((a, b) => a.family.localeCompare(b.family) || Number(a.unique) - Number(b.unique) || a.name.localeCompare(b.name));
// Variants with the same power rating hit as hard as the rest of their family.
for (const item of items) if (!item.power && item.stats) {
  const twin = items.find((other) => other.power && other.family === item.family && other.slot === item.slot && other.stats?.[0] === item.stats[0]);
  if (twin) item.power = twin.power;
}
// Where a high number proved the table right, it is right for the whole family.
const proven = new Map(items.flatMap((item) => (item.power?.measured ? [[item.family, item.power]] : [])));
for (const item of items) if (item.power?.kind === "damage" && proven.has(item.family)) {
  item.power = { ...proven.get(item.family) };
  delete item.power.measured;
}
console.log(`No numbers by power: ${items.filter((item) => !item.power && item.slot !== "armor").map(({ name }) => name).join(", ")}`);

// Enchantments that only come built into some items; the wiki lists them without tiers.
const exclusiveText = enchantmentPage.slice(enchantmentPage.search(/^=== *Exclusive/m), enchantmentPage.search(/^=== *Mob-exclusive/m));
for (const row of exclusiveText.split(/\n\|-[^\n]*/)) {
  const cells = row.trim().replace(/^\|/, "").split(/\n\s*\|/).map((cell) => cell.trim()), name = plain(cells[1] ?? "");
  if (!/\{\{MCD\|/.test(cells[1] ?? "")) continue;
  const slug = slugify(name);
  for (const slot of new Set(items.filter((item) => item.builtIn.includes(slug)).map((item) => item.slot)))
    if (!enchantments.some((entry) => entry.slot === slot && entry.slug === slug)) enchantments.push({
      slug, name, slot, file: fileName(cells[0]), powerful: false, exclusive: true, description: plain(cells[2]).split("\n").at(-1),
      tierText: "", tiers: [], stackable: false, soul: false, source_url: pageUrl("Enchantment"),
    });
}

rmSync(imageDir, { recursive: true, force: true });
mkdirSync(imageDir, { recursive: true });
const files = [...new Set([...items, ...enchantments].flatMap(({ file }) => file ?? []))], images = new Map();
for (const part of chunks(files, 40)) {
  const { query: data } = await query({ action: "query", prop: "imageinfo", iiprop: "url", iiurlwidth: "128", redirects: "1", titles: part.map((file) => `File:${file}`).join("|") });
  const moved = new Map([...(data.normalized ?? []), ...(data.redirects ?? [])].map(({ from, to }) => [from, to]));
  const download = async (file) => {
    let title = `File:${file}`;
    while (moved.has(title)) title = moved.get(title);
    const info = data.pages.find((page) => page.title === title)?.imageinfo?.[0] ?? fail(`No image ${file}`);
    const response = await fetch(info.thumburl ?? info.url, { headers });
    if (!response.ok) fail(`Image ${file}: ${response.status}`);
    const target = `${slugify(file.replace(/\.\w+$/, ""))}${file.match(/\.\w+$/)[0].toLowerCase()}`;
    writeFileSync(join(imageDir, target), Buffer.from(await response.arrayBuffer()));
    images.set(file, `/mcd1/${target}`);
  };
  // A few at a time: quick, without flooding the wiki.
  for (const group of chunks(part, 6)) await Promise.all(group.map(download));
}
for (const { name, slot, builtIn } of items) for (const slug of builtIn)
  if (!enchantments.some((entry) => entry.slot === slot && entry.slug === slug)) console.warn(`! ${name}: built-in "${slug}" is not in the ${slot} list`);
// Shared links store these numbers, so an entry keeps its number forever and a number is never reused.
const catalogFile = join(root, "src/features/mcd1/mcd1.catalog.json");
const previous = existsSync(catalogFile) ? JSON.parse(readFileSync(catalogFile, "utf8")) : { items: [], enchantments: [] };
const nextIds = previous.nextIds ?? { items: 1, enchantments: 1 };
const retired = {};
function numbered(kind, list) {
  const result = keepNumbers(previous[kind], previous.retired?.[kind], nextIds[kind], list);
  nextIds[kind] = result.next;
  retired[kind] = result.retired;
  for (const [key, id] of Object.entries(result.retired)) console.warn(`! ${kind} ${key} (number ${id}) is gone from the wiki: shared links and saved builds lose it. If it was renamed, move its number to the new name.`);
  return result.list;
}
const finish = ({ file, ...entry }) => ({ ...entry, image: images.get(file) ?? null });
const lines = (kind, list) => numbered(kind, list).map((entry) => JSON.stringify(finish(entry))).join(",\n");
const itemLines = lines("items", items), enchantmentLines = lines("enchantments", enchantments);
writeFileSync(catalogFile, `{\n"nextIds": ${JSON.stringify(nextIds)},\n"retired": ${JSON.stringify(retired)},\n"items": [\n${itemLines}\n],\n"enchantments": [\n${enchantmentLines}\n]\n}\n`);
console.log(`${items.length} items, ${enchantments.length} enchantments, ${images.size} images`);
// Where items drop, for their own pages. Also works alone: node tools/mcd1/sources.mjs
await import("./sources.mjs");
