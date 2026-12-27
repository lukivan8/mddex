import {
  MCD1_GEAR_SLOTS,
  mcd1BuiltInTier,
  mcd1Enchantment,
  mcd1Item,
  mcd1WornItem,
  type Mcd1Build,
  type Mcd1Enchantment,
  type Mcd1Item,
  type Mcd1BuiltInTier,
} from "./mcd1.build";

const HEALING = new Set([
  "leeching", "anima-conduit", "radiance", "radiance-shot", "health-synergy",
  "explorer", "food-reserves",
]);
const DEFENCE = new Set([
  "death-barter", "life-boost", "potion-barrier", "chilling", "deflect",
  "guarding-strike", "weakening", "snowball", "stunning", "freezing",
  "emerald-shield", "environmental-protection", "thrive-under-pressure",
]);
/**
 * Damage reduction while an artifact is active.
 * Iron Hide Amulet: https://minecraft.wiki/w/Dungeons:Iron_Hide_Amulet
 * Gong of Weakening: an estimate. The wiki gives no number; 40% is what
 * The Dungeon Fish counts with, "pretty sure", after using 50% before
 * (youtube.com/watch?v=m-L5nNoJ7Hc, 2:04).
 */
const ACTIVE: Record<string, number> = {
  "iron-hide-amulet": 50,
  "gong-of-weakening": 40,
};

export type Mcd1Source = { key: string; name: string; entry: Mcd1Item | Mcd1Enchantment };
export type Mcd1Survival = {
  /** Share of damage that never lands, in percent. Chance to negate counts as its average. */
  always: number;
  alwaysFrom: string[];
  /** The same with every defensive artifact active at once. */
  active: number;
  activeFrom: string[];
  /** The Gong of Weakening is in there, whose number is not confirmed. */
  activeEstimated: boolean;
  healing: Mcd1Source[];
  defence: Mcd1Source[];
};

/** Reductions multiply: each one cuts what the others let through. */
const combined = (parts: number[]) =>
  Math.round((1 - parts.reduce((left, part) => left * (1 - part / 100), 1)) * 100);

export function mcd1Survival(build: Mcd1Build): Mcd1Survival {
  const always: number[] = [];
  const alwaysFrom: string[] = [];
  const healing = new Map<string, Mcd1Source>();
  const defence = new Map<string, Mcd1Source>();
  const add = (list: Map<string, Mcd1Source>, entry: Mcd1Source["entry"], name = entry.name) =>
    list.set(name, { key: name, name, entry });
  for (const slot of MCD1_GEAR_SLOTS) {
    const gear = build.gear[slot];
    const item = mcd1WornItem(gear);
    if (!gear || !item) continue;
    for (const { text } of item.properties) {
      const reduction = text.match(/^\+?(\d+)% damage reduction$/i);
      const negate = text.match(/^(\d+)% chance to negate hits$/i);
      const value = reduction ?? negate;
      if (value) {
        always.push(Number(value[1]));
        alwaysFrom.push(`${value[1]}% ${reduction ? "armor" : "negate"}`);
      }
      if (/life steal aura|healing boost/i.test(text)) add(healing, item, text);
      if (/invulnerability when rolling/i.test(text)) add(defence, item, text);
      // On other armor these two are a built-in enchantment, which is counted below.
      if (
        !item.builtIn.length &&
        /on emerald collection|environmental damage re(sistance|duction)/i.test(text)
      )
        add(defence, item, text);
    }
    const picks: { slug: string; tier: Mcd1BuiltInTier }[] = [
      ...item.builtIn.map((slug) => ({ slug, tier: mcd1BuiltInTier(item, slug) })),
      ...gear.enchantments.flatMap((pick) => pick ?? []),
      ...(gear.gilded ? [gear.gilded] : []),
    ];
    for (const { slug, tier } of picks) {
      const found = mcd1Enchantment(slot, slug);
      if (!found) continue;
      if (slug === "protection") {
        const value = Math.abs(parseInt(found.tiers[tier - 1]!, 10));
        always.push(value);
        alwaysFrom.push(`${value}% Protection`);
      }
      if (HEALING.has(slug)) add(healing, found);
      if (DEFENCE.has(slug)) add(defence, found);
    }
  }
  const active: number[] = [];
  const activeFrom: string[] = [];
  // Two of the same artifact do not add up.
  for (const slug of new Set(build.artifacts)) {
    const item = mcd1Item(slug);
    if (!item) continue;
    const value = ACTIVE[item.slug];
    if (value) {
      active.push(value);
      activeFrom.push(item.name);
    }
    if (["soul-healer", "totem-of-regeneration"].includes(item.slug)) add(healing, item);
    if (item.slug === "totem-of-shielding") add(defence, item);
  }
  return {
    always: combined(always),
    alwaysFrom,
    active: combined([...always, ...active]),
    activeFrom,
    activeEstimated: build.artifacts.includes("gong-of-weakening"),
    healing: [...healing.values()],
    defence: [...defence.values()],
  };
}
