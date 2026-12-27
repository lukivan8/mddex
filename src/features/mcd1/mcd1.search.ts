import { mcd1Enchantment, mcd1HasRolls, mcd1Items, type Mcd1Item } from "./mcd1.build";
import { MCD1_ROLLS } from "./mcd1.mystery";

/** Every word of the query has to appear somewhere in the text. */
export const mcd1Matcher = (query: string) => {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return (...text: string[]) => {
    const all = text.join(" ").toLowerCase();
    return words.every((word) => all.includes(word));
  };
};
/** What an item can be found by. */
export const mcd1ItemText = (item: Mcd1Item) => [
  item.name,
  item.slot === "artifact" ? "" : item.family,
  item.soul ? "soul" : "",
  ...item.properties.map(({ text }) => text),
  ...(mcd1HasRolls(item) ? MCD1_ROLLS.map(({ text }) => text) : []),
  ...item.builtIn.flatMap((slug) =>
    item.slot === "artifact" ? [] : (mcd1Enchantment(item.slot, slug)?.name ?? []),
  ),
];
/** Gear that takes soul enchantments, or an artifact that spends souls. */
export const mcd1UsesSouls = (item: Mcd1Item) =>
  item.slot === "artifact"
    ? item.properties.some(({ text }) => /^requires souls/i.test(text))
    : item.soul;

/** What the search starts with goes first. */
export const mcd1ByName =
  (query: string) => (a: { name: string }, b: { name: string }) =>
    Number(b.name.toLowerCase().startsWith(query)) -
    Number(a.name.toLowerCase().startsWith(query));

/** The basic item of a type: its stats and traits stand for the whole group. */
export const mcd1BaseOf = (item: Mcd1Item) =>
  mcd1Items.find(
    ({ slot, name }) => slot === item.slot && name === item.family,
  ) ?? item;

/** Types in alphabetical order, the basic item first; what the search starts with goes on top. */
export function mcd1ByType(items: Mcd1Item[], query: string) {
  const groups = new Map<string, Mcd1Item[]>();
  for (const item of items)
    groups.set(item.family, [...(groups.get(item.family) ?? []), item]);
  const starts = (item: Mcd1Item) => item.name.toLowerCase().startsWith(query);
  return [...groups]
    .map(([name, list]) => ({
      name,
      items: list
        .sort(
          (a, b) =>
            Number(a.unique) - Number(b.unique) || a.name.localeCompare(b.name),
        )
        .sort(mcd1ByName(query)),
    }))
    .sort(
      (a, b) =>
        Number(b.items.some(starts)) - Number(a.items.some(starts)) ||
        a.name.localeCompare(b.name),
    );
}
