// Reading minecraft.wiki: shared by import.mjs and sources.mjs.
const api = "https://minecraft.wiki/api.php";
export const headers = { "User-Agent": "catalog-import/1.0" };

export const slugify = (name) => name.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const pageUrl = (name) => `https://minecraft.wiki/w/Dungeons:${encodeURIComponent(name.replaceAll(" ", "_"))}`;
export const fail = (message) => { throw new Error(message); };

export async function query(params) {
  const response = await fetch(`${api}?${new URLSearchParams({ format: "json", formatversion: "2", ...params })}`, { headers });
  if (!response.ok) fail(`Wiki answered ${response.status}`);
  return response.json();
}
export const chunks = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

/** Wiki text of many pages, by the name that was asked for. */
export async function pages(names) {
  const result = new Map();
  for (const part of chunks(names, 40)) {
    const { query: data } = await query({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", redirects: "1", titles: part.map((name) => `Dungeons:${name}`).join("|") });
    const moved = new Map([...(data.normalized ?? []), ...(data.redirects ?? [])].map(({ from, to }) => [from, to]));
    const byTitle = new Map(data.pages.map((page) => [page.title, page.revisions?.[0].slots.main.content]));
    for (const name of part) {
      let title = `Dungeons:${name}`;
      while (moved.has(title)) title = moved.get(title);
      result.set(name, byTitle.get(title) ?? fail(`No wiki page for ${name}`));
    }
  }
  return result;
}

/** Wiki markup to plain text. */
export function plain(text) {
  let value = text.replace(/<!--[\s\S]*?-->/g, "").replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, "");
  for (let before; before !== value; ) {
    before = value;
    value = value
      .replace(/\{\{(?:MCD|MC|DuItemLink|DuEntityLink|DuLevelLink)\|([^{}|]*)(?:\|([^{}|]*))?[^{}]*\}\}/gi, (_, page, label) => label || page)
      .replace(/\{\{[^{}]*\}\}/g, "");
  }
  return value
    .replace(/\[\[(?:File|Image):[^\]]*\]\]/gi, "")
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/'{2,}/g, "")
    .split("\n").map((line) => line.replace(/^\s*\*+\s*/, "").replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
}

/** Fields of the first "Infobox Dungeons ..." template. */
export function infobox(text, name) {
  const start = text.indexOf("{{Infobox Dungeons");
  if (start < 0) fail(`${name}: no infobox`);
  const fields = {};
  let depth = 0, part = "";
  const save = () => { const at = part.indexOf("="); if (at > 0) fields[part.slice(0, at).trim().toLowerCase()] = part.slice(at + 1).trim(); part = ""; };
  for (let i = start + 2; i < text.length; i++) {
    const pair = text.slice(i, i + 2);
    if (pair === "}}" && depth === 0) { save(); return fields; }
    if (pair === "{{" || pair === "[[") { depth++; part += pair; i++; }
    else if (pair === "}}" || pair === "]]") { depth--; part += pair; i++; }
    else if (text[i] === "|" && depth === 0) save();
    else part += text[i];
  }
  return fail(`${name}: unfinished infobox`);
}

export const fileName = (text) => text?.match(/(?:File:)?([^|[\]\n<>]+?\.(?:png|gif))/i)?.[1].trim();
