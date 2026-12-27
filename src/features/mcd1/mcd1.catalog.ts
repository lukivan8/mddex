import {
  MCD1_GEAR_SLOTS,
  mcd1BuiltInTier,
  mcd1Enchantment,
  mcd1Enchantments,
  mcd1Item,
  mcd1Items,
  type Mcd1Enchantment,
  type Mcd1GearSlot,
  type Mcd1Item,
} from "./mcd1.build";
import {
  mcd1ByName,
  mcd1ByType,
  mcd1ItemText,
  mcd1Matcher,
  mcd1UsesSouls,
} from "./mcd1.search";

/** Named like the Dungeons 2 categories, so both catalogs share their tiles and addresses. */
export const MCD1_CATEGORIES = [
  "melee_weapon",
  "ranged_weapon",
  "armor",
  "artifact",
  "enchantment",
] as const;
export type Mcd1Category = (typeof MCD1_CATEGORIES)[number];
const SLOTS = {
  melee_weapon: "melee",
  ranged_weapon: "ranged",
  armor: "armor",
  artifact: "artifact",
} as const;

export type Mcd1CatalogFilters = {
  category?: Mcd1Category;
  q?: string;
  unique?: boolean;
  soul?: boolean;
};
/** An enchantment once, with every kind of gear it is the same on. */
export type Mcd1EnchantmentEntry = {
  key: string;
  entry: Mcd1Enchantment;
  slots: Mcd1GearSlot[];
};

export const mcd1EnchantmentEntries: Mcd1EnchantmentEntry[] = (() => {
  const list: Mcd1EnchantmentEntry[] = [];
  for (const entry of mcd1Enchantments) {
    const same = list.filter((other) => other.entry.slug === entry.slug);
    const match = same.find(
      ({ entry: other }) =>
        other.tierText === entry.tierText &&
        String(other.tiers) === String(entry.tiers),
    );
    if (match) match.slots.push(entry.slot);
    else
      list.push({
        key: same.length ? `${entry.slug}-${entry.slot}` : entry.slug,
        entry,
        slots: [entry.slot],
      });
  }
  return list.sort((a, b) => a.entry.name.localeCompare(b.entry.name));
})();

export const mcd1CategoryTotals = MCD1_CATEGORIES.map((category) => ({
  category,
  total:
    category === "enchantment"
      ? mcd1EnchantmentEntries.length
      : mcd1Items.filter(({ slot }) => slot === SLOTS[category]).length,
}));

export function mcd1Catalog({ category, q = "", unique, soul }: Mcd1CatalogFilters) {
  const query = q.toLowerCase().trim();
  const matches = mcd1Matcher(q);
  const slots = category
    ? category === "enchantment"
      ? []
      : [SLOTS[category]]
    : [...MCD1_GEAR_SLOTS, "artifact" as const];
  const items: Mcd1Item[] = slots.flatMap((slot) => {
    const found = mcd1Items.filter(
      (item) =>
        item.slot === slot &&
        (!unique || item.unique) &&
        (!soul || mcd1UsesSouls(item)) &&
        matches(...mcd1ItemText(item)),
    );
    return slot === "artifact"
      ? found.sort(mcd1ByName(query))
      : mcd1ByType(found, query).flatMap((group) => group.items);
  });
  const enchantments =
    (category && category !== "enchantment") || unique
      ? []
      : mcd1EnchantmentEntries.filter(
          ({ entry }) =>
            (!soul || entry.soul) &&
            matches(entry.name, entry.description, entry.tierText),
        );
  return { items, enchantments };
}

export const mcd1CatalogEntry = (key?: string) => {
  const item = mcd1Item(key);
  if (item) return { item };
  const enchantment = mcd1EnchantmentEntries.find((entry) => entry.key === key);
  return enchantment && { enchantment };
};

export const builtInMcd1 = (item: Mcd1Item) => {
  const { slot } = item;
  return slot === "artifact"
    ? []
    : item.builtIn.flatMap((slug) => {
        const found = mcd1Enchantment(slot, slug);
        return found ? { ...found, tier: mcd1BuiltInTier(item, slug) } : [];
      });
};

export const MCD1_SLOT_LABELS: Record<Mcd1GearSlot, string> = {
  melee: "Melee",
  ranged: "Ranged",
  armor: "Armor",
};
export const mcd1Fits = ({ slots }: Mcd1EnchantmentEntry) =>
  slots.map((slot) => MCD1_SLOT_LABELS[slot]).join(", ");

declare module "@tanstack/react-router" {
  interface HistoryState {
    mcd1Filters?: Mcd1CatalogFilters;
  }
}
