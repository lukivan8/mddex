// Where Minecraft Dungeons (the first game) items come from, and the attacks of its melee weapons.
// Rewrites src/features/mcd1/mcd1.sources.json and the pictures in public/mcd1/places/.
//   node tools/mcd1/sources.mjs
// Reads the "Obtaining" and "Stats" sections of the item pages on minecraft.wiki (CC BY-NC-SA 3.0).
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chunks, fail, headers, infobox, pages, plain, query, slugify } from "./wiki.mjs";

const root = join(import.meta.dirname, "../..");
const imageDir = join(root, "public/mcd1/places");
const { items } = JSON.parse(readFileSync(join(root, "src/features/mcd1/mcd1.catalog.json"), "utf8"));
const itemPages = await pages(items.map(({ name }) => name));

/** The same place under the names the wiki uses for it. */
const SAME = { Tower: "The Tower", "Village merchant": "Village Merchant", "Watcher of The End": "Watcher of the End" };
const PAGES = { "The Tower (mob)": "The Tower (Ancient)" };
const TITLES = { "The Tower (mob)": "The Tower" };
const MERCHANT = /Merchant$|^Gift Wrapper$/;
const places = new Map();
function place(name, kind) {
  const known = SAME[name] ?? name;
  const slug = slugify(known) || (kind === "mission" ? "secret-mission" : "secret-ancient");
  if (!places.has(slug)) places.set(slug, { slug, name: TITLES[known] ?? known, page: PAGES[known] ?? known, kind });
  if (places.get(slug).kind !== kind) fail(`${name} is both ${places.get(slug).kind} and ${kind}`);
  return slug;
}

/** One "Obtaining" section: [place, lowest difficulty, only in daily trials] for each line. */
function sourcesOf(name, text) {
  const at = text.search(/^==\s*Obtaining\s*==/m);
  if (at < 0) fail(`${name}: no "Obtaining"`);
  const found = [];
  let heading = "";
  for (const line of text.slice(at).split("\n").slice(1)) {
    if (/^==[^=]/.test(line)) break;
    heading = line.match(/^===+\s*(.*?)\s*===/)?.[1] ?? heading;
    if (!line.startsWith("*")) continue;
    // "Equipped" mobs carry the item, which does not mean that they drop it.
    if (/\(Equipped\)/i.test(line)) continue;
    const link = line.match(/\{\{(?:Du|Dungeons)(Level|Entity|Misc)Link\|([^}|]*)/);
    const event = heading === "Events" ? (line.match(/\{\{(?:MCD|DuMiscLink)\|([^}|]*)/)?.[1] ?? line.match(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/)?.[1]) : undefined;
    if (!link && !event) fail(`${name}: "${line}"`);
    const kind = event ? "event" : link[1] === "Level" ? "mission" : MERCHANT.test(link[2].replace("merchant", "Merchant")) ? "merchant" : "ancient";
    const difficulty = kind === "mission" ? line.match(/Adventure\b|Apocalypse\b/g)?.sort()[0] : undefined;
    const daily = /DuMiscSprite\|Daily Trial/.test(line);
    const slug = place(event ?? link[2], kind);
    if (!found.some(([other]) => other === slug)) found.push(daily ? [slug, difficulty ?? null, 1] : difficulty ? [slug, difficulty] : [slug]);
  }
  if (!found.length) console.warn(`! ${name}: no sources`);
  return found;
}

/** Rows of the hit table: name, damage, seconds, area, splash drop-off, knockback. */
function attacksOf(name, text) {
  const table = [...text.matchAll(/\{\|[\s\S]*?\n\|\}/g)].map(([part]) => part).find((part) => /Base damage/i.test(part));
  if (!table) return fail(`${name}: no attack table`);
  return table.split(/\n\|-[^\n]*/).slice(1).flatMap((row) => {
    const cells = row.split(/\n\s*\|(?!\})/).slice(1).map((cell) => plain(cell).replace(/\n\|?\}$/, ""));
    if (!/^Hit/.test(cells[0] ?? "")) return [];
    const [hit, damage, time, area, splash, knockback] = cells;
    if (![damage, parseFloat(time), knockback].every((value) => Number.isFinite(Number(value)))) fail(`${name}: "${cells}"`);
    return [[hit, Number(damage), parseFloat(time), area.replace("infront", "in front").replace("around hero", "around player"), splash, Number(knockback)]];
  });
}

/** Arrows a ranged weapon starts with. Left out when the page gives two different numbers. */
function ammoOf(name, text) {
  const numbers = [/^\*\s*Quiver:\s*(\d+)/m, /quiver starts with (\d+) arrows/i, /^\*\s*Arrow count\s*=\s*(\d+)/m].flatMap((pattern) => text.match(pattern)?.[1] ?? []);
  if (new Set(numbers).size > 1) console.warn(`! ${name}: ammo ${numbers.join(" or ")}, left out`);
  return new Set(numbers).size === 1 ? Number(numbers[0]) : undefined;
}

const runesOf = (text) => text.match(/\|\s*runes\s*=\s*\{\{DuRunes\|([A-Z|]+)\}\}/)?.[1].replaceAll("|", "") ?? "";
const details = items.map(({ slug, name, slot }) => {
  const text = itemPages.get(name), ammo = slot === "ranged" ? ammoOf(name, text) : undefined;
  return [slug, {
    sources: sourcesOf(name, text), runes: runesOf(text) || fail(`${name}: no runes`),
    ...(slot === "melee" ? { attacks: attacksOf(name, text) } : {}), ...(ammo ? { ammo } : {}),
    // What the artifact does, in the game's words.
    ...(slot === "artifact" ? { effect: plain(infobox(text, name).flavor ?? "") || fail(`${name}: no effect`) } : {}),
  }];
});

const placePages = await pages([...new Set([...places.values()].map(({ page }) => page))]);
for (const entry of places.values()) {
  const text = placePages.get(entry.page);
  if (entry.kind === "mission") {
    infobox(text, entry.name);
    entry.dlc = text.match(/\{\{DungeonsDLC\|([^}|]+)/)?.[1];
  }
  if (entry.kind === "ancient") entry.runes = [...text.split(/^==/m)[0].matchAll(/\{\{DuMiscSprite\|Rune ([A-Z])\}\}/g)].map(([, rune]) => rune).join("");
  if (entry.kind === "ancient" && !entry.runes) console.warn(`! ${entry.name}: no runes`);
}

rmSync(imageDir, { recursive: true, force: true });
mkdirSync(imageDir, { recursive: true });
async function download(url, name) {
  const response = await fetch(url, { headers });
  if (!response.ok) fail(`${url}: ${response.status}`);
  writeFileSync(join(imageDir, name), Buffer.from(await response.arrayBuffer()));
  return `/mcd1/places/${name}`;
}
const downloads = [];
// Missions and events have a picture of the place.
const pictured = [...places.values()].filter(({ kind }) => kind === "mission" || kind === "event");
for (const part of chunks(pictured, 40)) {
  const { query: data } = await query({ action: "query", prop: "pageimages", piprop: "thumbnail", pithumbsize: "160", pilimit: "50", redirects: "1", titles: part.map(({ page }) => `Dungeons:${page}`).join("|") });
  const moved = new Map((data.redirects ?? []).map(({ from, to }) => [from, to]));
  for (const entry of part) {
    const title = `Dungeons:${entry.page}`;
    const url = data.pages.find((page) => page.title === (moved.get(title) ?? title))?.thumbnail?.source ?? fail(`No picture of ${entry.name}`);
    downloads.push(async () => { entry.image = await download(url, `${entry.slug}.${url.match(/\.(png|jpg)/i)[1].toLowerCase()}`); });
  }
}
// Merchants, ancient mobs and runes have the icons the game uses.
const RUNES = [...new Set(details.map(([, { runes }]) => runes).join("") + [...places.values()].map(({ runes }) => runes ?? "").join(""))].sort();
const icons = [...[...places.values()].filter(({ kind }) => kind === "merchant" || kind === "ancient").map((entry) => ({ entry, name: entry.slug, text: `{{DuEntityLink|${entry.page}}}` })), ...RUNES.map((rune) => ({ name: `rune-${rune.toLowerCase()}`, text: `{{DuMiscSprite|Rune ${rune}}}` }))];
const { parse } = await query({ action: "parse", prop: "text", contentmodel: "wikitext", text: icons.map(({ text }) => `* ${text}`).join("\n") });
const drawn = parse.text.split("<li>").slice(1);
if (drawn.length !== icons.length) fail("The wiki drew another number of icons");
icons.forEach(({ entry, name }, index) => {
  const url = drawn[index].match(/src="(\/images\/[^"]+)"/)?.[1];
  if (!url) return void console.warn(`! ${name}: no icon`);
  downloads.push(async () => { const image = await download(`https://minecraft.wiki${url}`, `${name}.png`); if (entry) entry.image = image; });
});
for (const group of chunks(downloads, 6)) await Promise.all(group.map((run) => run()));

const order = ["mission", "merchant", "ancient", "event"];
const list = [...places.values()].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.name.localeCompare(b.name));
const placeLines = list.map(({ slug, name, kind, dlc, runes, image }) => `${JSON.stringify(slug)}: ${JSON.stringify({ name, kind, ...(dlc ? { dlc } : {}), ...(runes ? { runes } : {}), image: image ?? null })}`);
writeFileSync(join(root, "src/features/mcd1/mcd1.sources.json"), `{\n"places": {\n${placeLines.join(",\n")}\n},\n"items": {\n${details.map(([slug, entry]) => `${JSON.stringify(slug)}: ${JSON.stringify(entry)}`).join(",\n")}\n}\n}\n`);
console.log(`${list.length} places, ${downloads.length} pictures, sources of ${details.length} items`);
