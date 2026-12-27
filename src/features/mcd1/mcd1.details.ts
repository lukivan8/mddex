import {
  mcd1Items,
  mcd1TierEffect,
  type Mcd1Item,
} from "./mcd1.build";
import { builtInMcd1, mcd1CatalogEntry, mcd1Fits } from "./mcd1.catalog";
import { mcd1PowerCurve } from "./mcd1.power";
import data from "./mcd1.sources.json";

/** Where items come from and how weapons hit; tools/mcd1/sources.mjs collects it. */
export const MCD1_SOURCE_KINDS = ["mission", "merchant", "ancient", "event"] as const;
export type Mcd1SourceKind = (typeof MCD1_SOURCE_KINDS)[number];
type Place = {
  name: string;
  kind: Mcd1SourceKind;
  dlc?: string;
  /** Ancient mobs: the runes the offered gear has to carry at least. */
  runes?: string;
  image: string | null;
};
export type Mcd1Source = Place & {
  slug: string;
  /** The lowest difficulty it drops on; missing when the wiki names none. */
  difficulty?: string;
  /** Only in daily trials of the mission. */
  daily: boolean;
};
export type Mcd1Attack = {
  from: number;
  to: number;
  /** Damage of one hit in the wiki's units: five times the damage at power 1. */
  damage: number;
  time: number;
  area: string;
  dropOff: string;
  knockback: number;
};
export type Mcd1ItemDetails = {
  sources: Mcd1Source[];
  runes: string;
  attacks: Mcd1Attack[];
  ammo?: number;
  /** Artifacts: what using it does. */
  effect?: string;
};
type Row = [string, number, number, string, string, number];
const places = data.places as Record<string, Place>;
const entries = data.items as unknown as Record<
  string,
  {
    sources: [string, (string | null)?, number?][];
    runes: string;
    attacks?: Row[];
    ammo?: number;
    effect?: string;
  }
>;

/** Hits in a row that are all the same become one line. */
function attacksOf(rows: Row[]) {
  const list: Mcd1Attack[] = [];
  for (const [hit, damage, time, area, dropOff, knockback] of rows) {
    const [from = 1, to = from] = (hit.match(/\d+/g) ?? []).map(Number);
    const last = list.at(-1);
    if (
      last &&
      last.damage === damage &&
      last.time === time &&
      last.area === area &&
      last.dropOff === dropOff &&
      last.knockback === knockback
    )
      last.to = to;
    else list.push({ from, to, damage, time, area, dropOff, knockback });
  }
  return list;
}

export function mcd1ItemDetails(slug: string): Mcd1ItemDetails | undefined {
  const entry = entries[slug];
  if (!entry) return undefined;
  return {
    sources: entry.sources.map(([place, difficulty, daily]) => ({
      slug: place,
      ...places[place]!,
      ...(difficulty ? { difficulty } : {}),
      daily: !!daily,
    })),
    runes: entry.runes,
    attacks: attacksOf(entry.attacks ?? []),
    ...(entry.ammo ? { ammo: entry.ammo } : {}),
    ...(entry.effect ? { effect: entry.effect } : {}),
  };
}

/** Estimated damage of one hit at an item power. */
export function mcd1HitDamage(
  item: Mcd1Item,
  attacks: Mcd1Attack[],
  attack: Mcd1Attack,
  power: number,
) {
  const weakest = Math.min(...attacks.map(({ damage }) => damage));
  // Some weapons became stronger after their hits were measured; the item's own number is newer.
  const base =
    item.power && item.power.kind !== "duration" ? item.power.min : weakest / 5;
  return (attack.damage / weakest) * base * mcd1PowerCurve(power);
}
export const mcd1ComboDamage = (item: Mcd1Item, attacks: Mcd1Attack[], power: number) =>
  attacks.reduce(
    (sum, attack) =>
      sum + (attack.to - attack.from + 1) * mcd1HitDamage(item, attacks, attack, power),
    0,
  );
export const mcd1ComboTime = (attacks: Mcd1Attack[]) =>
  attacks.reduce((sum, { from, to, time }) => sum + (to - from + 1) * time, 0);

export const mcd1Family = (item: Mcd1Item) =>
  mcd1Items.filter(
    ({ slot, family, slug }) =>
      slot === item.slot && family === item.family && slug !== item.slug,
  );

const list = (names: string[], most: number) => {
  const shown = names.slice(0, most);
  if (names.length > most) shown.push(`${names.length - most} more`);
  return shown.length > 1
    ? `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}`
    : (shown[0] ?? "");
};

/** All a page needs besides the catalog, with the title and text search results show. */
export function mcd1Entry(key: string) {
  const found = mcd1CatalogEntry(key);
  if (!found) return undefined;
  if (found.enchantment) {
    const { entry } = found.enchantment;
    const effect = mcd1TierEffect(entry, 3) || entry.description;
    return {
      key,
      title: `${entry.name} · Minecraft Dungeons 1`,
      description: `${entry.name}, ${entry.powerful ? "a powerful" : "an"} enchantment for ${mcd1Fits(found.enchantment).toLowerCase()} gear in the first Minecraft Dungeons${entry.exclusive ? "" : ", at tier III"}: ${effect}`,
    };
  }
  const { item } = found;
  const details = mcd1ItemDetails(item.slug)!;
  const what =
    item.slot === "artifact"
      ? "artifact"
      : item.slot === "armor"
        ? "armor"
        : `${item.slot} weapon`;
  const builtIn = builtInMcd1(item).map(({ name }) => name);
  const missions = details.sources.filter(({ kind }) => kind === "mission");
  return {
    key,
    title: `${item.name} · Minecraft Dungeons 1`,
    description: [
      `${item.name}, ${item.unique ? "a unique" : what === "melee weapon" || what === "ranged weapon" ? "a" : "an"} ${what} in the first Minecraft Dungeons.`,
      details.effect,
      builtIn.length > 0 && `Built in: ${list(builtIn, 3)}.`,
      missions.length > 0 && `Found in ${list(missions.map(({ name }) => name), 4)}.`,
    ]
      .filter(Boolean)
      .join(" "),
    details,
  };
}
