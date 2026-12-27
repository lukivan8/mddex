import data from "./mcd1.catalog.json";
import { mcd1MaxPower, type Mcd1PowerScale } from "./mcd1.power";
import {
  cleanMcd1Rolls,
  MCD1_DRAWBACK,
  MCD1_MYSTERY_ARMOR,
  mcd1Roll,
  mcd1RollFits,
  mcd1RollTone,
} from "./mcd1.mystery";
import {
  MCD1_ARTIFACT_COUNT,
  MCD1_GEAR_SLOTS,
  MCD1_ROLL_COUNT,
  type Mcd1Build,
  type Mcd1Gear,
  type Mcd1GearSlot,
  type Mcd1Pick,
  type Mcd1Tier,
} from "./mcd1.schema";
export * from "./mcd1.schema";

/** Players pick tiers I to III; some items are built with more, shown as tier V. */
export type Mcd1BuiltInTier = Mcd1Tier | 5;

export type Mcd1Item = {
  /** Permanent number, used in shared links. */
  id: number;
  slug: string;
  name: string;
  slot: Mcd1GearSlot | "artifact";
  /** The common item a unique is a variant of; its own name for common items. */
  family: string;
  unique: boolean;
  /** Comes from seasonal events. */
  event: boolean;
  /** What item power changes, when the wiki has numbers for it. */
  power?: Mcd1PowerScale;
  /** Weapons only, on the game's 0–14 scale: power, speed, area (or ammo). */
  stats?: number[];
  description: string;
  properties: { kind: "regular" | "unique" | "soul" | "cooldown" | "bonus" | "drawback"; text: string }[];
  /** Accepts soul enchantments. */
  soul: boolean;
  /** Slugs of enchantments the item always has. */
  builtIn: string[];
  /** Tiers of the built-in enchantments that are not at tier I. */
  builtInTiers?: Record<string, Mcd1BuiltInTier>;
  image: string;
  source_url: string;
};
export type Mcd1Enchantment = {
  /** Permanent number, used in shared links. */
  id: number;
  slug: string;
  name: string;
  slot: Mcd1GearSlot;
  powerful: boolean;
  description: string;
  tierText: string;
  tiers: string[];
  /** The number at tier V, which only built-in enchantments reach. */
  tierFive?: string;
  /** May be picked in more than one slot of the same item. */
  stackable: boolean;
  /** Only fits gear that accepts soul enchantments. */
  soul: boolean;
  /** Only ever built into items; players cannot pick it. */
  exclusive?: boolean;
  image: string | null;
  source_url: string;
};
export const mcd1Items = data.items as Mcd1Item[];
export const mcd1Enchantments = data.enchantments as Mcd1Enchantment[];
const itemsBySlug = new Map(mcd1Items.map((item) => [item.slug, item]));
// The same enchantment can have different numbers on melee, ranged and armor.
const enchantmentsByKey = new Map(
  mcd1Enchantments.map((entry) => [`${entry.slot}/${entry.slug}`, entry]),
);
export const mcd1Item = (slug?: string | null) =>
  slug ? itemsBySlug.get(slug) : undefined;
export const mcd1Enchantment = (slot: Mcd1GearSlot, slug?: string | null) =>
  slug ? enchantmentsByKey.get(`${slot}/${slug}`) : undefined;

/** The item as it is worn: Mystery Armor with the effects it rolled. */
export function mcd1WornItem(gear?: Mcd1Gear | null): Mcd1Item | undefined {
  const item = mcd1Item(gear?.item);
  const rolls = gear?.rolls;
  if (!item || !rolls || !mcd1HasRolls(item)) return item;
  const found = rolls.flatMap((slug) => mcd1Roll(slug) ?? []);
  if (!found.length) return item;
  return {
    ...item,
    properties: found.map((roll) => ({ kind: mcd1RollTone(roll), text: roll.text })),
    // It takes soul enchantments only with the soul effect; until both are known it may have it.
    soul:
      rolls.includes("souls-gathered") ||
      rolls.slice(0, MCD1_DRAWBACK).some((slug) => !slug),
  };
}
export const mcd1HasRolls = (item?: Mcd1Item) => item?.slug === MCD1_MYSTERY_ARMOR;

export const MCD1_TIERS: readonly Mcd1Tier[] = [1, 2, 3];
export const mcd1Numeral = (tier: Mcd1BuiltInTier) =>
  tier === 5 ? "V" : "I".repeat(tier);
export const mcd1BuiltInTier = (item: Mcd1Item, slug: string): Mcd1BuiltInTier =>
  item.builtInTiers?.[slug] ?? 1;
const noArtifacts = () =>
  Array.from({ length: MCD1_ARTIFACT_COUNT }, () => null);

export type Mcd1Target =
  | { kind: "gear"; slot: Mcd1GearSlot }
  | { kind: "artifact"; index: number }
  | { kind: "enchantment"; slot: Mcd1GearSlot; index: number }
  | { kind: "gilded"; slot: Mcd1GearSlot }
  | { kind: "roll"; slot: "armor"; index: number };

export const emptyMcd1Build = (id: string, name = ""): Mcd1Build => ({
  id,
  name,
  updatedAt: new Date().toISOString(),
  gear: { melee: null, ranged: null, armor: null },
  artifacts: noArtifacts(),
  artifactPower: noArtifacts(),
});

export const mcd1FilledSlots = (build: Mcd1Build) =>
  MCD1_GEAR_SLOTS.filter((slot) => build.gear[slot]).length +
  build.artifacts.filter(Boolean).length;

/** Every pick on the item except the one at `position`. */
function otherPicks(gear: Mcd1Gear, position: number | "gilded") {
  return [
    ...gear.enchantments.filter((_, index) => index !== position),
    position === "gilded" ? null : gear.gilded,
  ].flatMap((pick) => (pick ? [pick.slug] : []));
}

/** Why an enchantment cannot go in a slot, or undefined when it can. */
export function mcd1EnchantmentIssue(
  enchantment: Mcd1Enchantment,
  gear: Mcd1Gear,
  position: number | "gilded",
): string | undefined {
  const item = mcd1WornItem(gear);
  if (!item || item.slot !== enchantment.slot || enchantment.exclusive)
    return "Does not fit this gear";
  if (item.builtIn.includes(enchantment.slug)) return "Already built in";
  if (enchantment.soul && !item.soul) return "Needs soul gear";
  if (
    !enchantment.stackable &&
    otherPicks(gear, position).includes(enchantment.slug)
  )
    return "Already used on this item";
  return undefined;
}

/**
 * Equips an item. Like the MCD2 build maker, enchantments stay even when they
 * do not fit the new item; mcd1BuildIssues lists them so nothing vanishes unseen.
 */
export function equipMcd1Gear(
  build: Mcd1Build,
  slot: Mcd1GearSlot,
  item: string | null,
): Mcd1Build {
  const old = build.gear[slot];
  const next: Mcd1Gear | null = item
    ? {
        ...(old?.power ? { power: old.power } : {}),
        item,
        enchantments: old?.enchantments ?? [null, null, null],
        gilded: old?.gilded ?? null,
        ...(old?.rolls && old.item === item ? { rolls: old.rolls } : {}),
      }
    : null;
  return { ...build, gear: { ...build.gear, [slot]: next } };
}

/** Enchantments that do not fit the item they are on. */
export function mcd1BuildIssues(build: Mcd1Build): string[] {
  return MCD1_GEAR_SLOTS.flatMap((slot) => {
    const gear = build.gear[slot];
    if (!gear) return [];
    const picks: [Mcd1Pick | null, number | "gilded"][] = [
      ...gear.enchantments.map((pick, index): [Mcd1Pick | null, number] => [pick, index]),
      [gear.gilded, "gilded"],
    ];
    return picks.flatMap(([pick, position]) => {
      const found = mcd1Enchantment(slot, pick?.slug);
      const issue = found && mcd1EnchantmentIssue(found, gear, position);
      return issue
        ? [`${found.name} on ${mcd1Item(gear.item)?.name}: ${issue.toLowerCase()}`]
        : [];
    });
  });
}

const FLOW: readonly (number | "gilded")[] = [0, 1, 2, "gilded"];
const FLOW_SLOTS = [...MCD1_GEAR_SLOTS, "artifact"] as const;
export const mcd1PositionTarget = (
  slot: Mcd1GearSlot,
  position: number | "gilded",
): Mcd1Target =>
  position === "gilded"
    ? { kind: "gilded", slot }
    : { kind: "enchantment", slot, index: position };

/** First empty position after the current one, then from the start. */
function emptyAfter<T>(positions: readonly T[], current: number, filled: (value: T) => boolean) {
  return [...positions.slice(current + 1), ...positions.slice(0, Math.max(current, 0))].find(
    (value) => !filled(value),
  );
}

/**
 * Where the picker goes after a choice: item, its enchantments, gilded slot.
 * Undefined when nothing on the item is empty, so the picker stays put.
 */
export function nextMcd1Target(
  build: Mcd1Build,
  target: Mcd1Target,
): Mcd1Target | undefined {
  if (target.kind === "artifact") {
    const next = emptyAfter(
      build.artifacts.map((_, index) => index),
      target.index,
      (index) => !!build.artifacts[index],
    );
    return next === undefined ? undefined : { kind: "artifact", index: next };
  }
  const gear = build.gear[target.slot];
  if (!gear) return undefined;
  // Most rolls have no drawback, so the picker does not stop there.
  const rolls: Mcd1Target[] = mcd1HasRolls(mcd1Item(gear.item))
    ? [0, 1].map((index) => ({ kind: "roll", slot: "armor", index }))
    : [];
  const flow = [
    ...rolls,
    ...FLOW.map((position) => mcd1PositionTarget(target.slot, position)),
  ];
  const key = JSON.stringify(target);
  return emptyAfter(
    flow,
    flow.findIndex((entry) => JSON.stringify(entry) === key),
    (entry) =>
      Boolean(
        entry.kind === "roll"
          ? gear.rolls?.[entry.index]
          : entry.kind === "enchantment"
            ? gear.enchantments[entry.index]
            : gear.gilded,
      ),
  );
}

/** The item after this one: melee, ranged, armor, artifacts. */
export function nextMcd1Item(target: Mcd1Target): Mcd1Target | undefined {
  if (target.kind === "artifact") return undefined;
  const next = FLOW_SLOTS[FLOW_SLOTS.indexOf(target.slot) + 1]!;
  return next === "artifact"
    ? { kind: "artifact", index: 0 }
    : { kind: "gear", slot: next };
}

export function enchantMcd1Gear(
  build: Mcd1Build,
  slot: Mcd1GearSlot,
  position: number | "gilded",
  pick: Mcd1Pick | null,
): Mcd1Build {
  const gear = build.gear[slot];
  if (!gear) return build;
  if (pick) {
    const found = mcd1Enchantment(slot, pick.slug);
    if (!found || mcd1EnchantmentIssue(found, gear, position)) return build;
  }
  const next: Mcd1Gear =
    position === "gilded"
      ? { ...gear, gilded: pick }
      : {
          ...gear,
          enchantments: gear.enchantments.map((old, index) =>
            index === position ? pick : old,
          ),
        };
  return { ...build, gear: { ...build.gear, [slot]: next } };
}

/** Sets one effect of Mystery Armor; the same effect cannot be there twice. */
export function setMcd1Roll(
  build: Mcd1Build,
  position: number,
  slug: string | null,
): Mcd1Build {
  const gear = build.gear.armor;
  if (!gear || !mcd1HasRolls(mcd1Item(gear.item))) return build;
  const old = gear.rolls ?? Array.from({ length: MCD1_ROLL_COUNT }, () => null);
  if (slug) {
    const found = mcd1Roll(slug);
    if (!found || !mcd1RollFits(found, position)) return build;
    if (old.some((other, index) => other === slug && index !== position)) return build;
  }
  const next = { ...gear };
  delete next.rolls;
  const rolls = cleanMcd1Rolls(old.map((other, index) => (index === position ? slug : other)));
  return { ...build, gear: { ...build.gear, armor: { ...next, ...(rolls && { rolls }) } } };
}

export const setMcd1Artifact = (
  build: Mcd1Build,
  index: number,
  slug: string | null,
): Mcd1Build => ({
  ...build,
  artifacts: build.artifacts.map((old, i) => (i === index ? slug : old)),
  artifactPower: build.artifactPower.map((old, i) =>
    i === index && !slug ? null : old,
  ),
});

/** Where an item sits: its slot, or the number of the artifact. */
export type Mcd1Place = Mcd1GearSlot | number;
export const mcd1ItemPower = (
  build: Mcd1Build,
  place: Mcd1Place,
): number | undefined =>
  (typeof place === "number"
    ? build.artifactPower[place]
    : build.gear[place]?.power) ?? undefined;
export function setMcd1ItemPower(
  build: Mcd1Build,
  place: Mcd1Place,
  power: number | null,
): Mcd1Build {
  if (typeof place === "number")
    return {
      ...build,
      artifactPower: build.artifactPower.map((old, index) =>
        index === place
          ? power && Math.min(power, mcd1MaxPower("artifact"))
          : old,
      ),
    };
  const gear = build.gear[place];
  if (!gear) return build;
  const next = { ...gear };
  delete next.power;
  if (power) next.power = power;
  return { ...build, gear: { ...build.gear, [place]: next } };
}

/**
 * Points to reach a tier: common 1+2+3, powerful 2+3+4, and one more per tier
 * on gilded gear. https://minecraft.wiki/w/Dungeons:Enchantment
 */
export function mcd1EnchantmentCost(
  powerful: boolean,
  gilded: boolean,
  tier: Mcd1Tier,
) {
  const extra = Number(powerful) + Number(gilded);
  return (tier * (tier + 1)) / 2 + tier * extra;
}

export function mcd1GearCost(slot: Mcd1GearSlot, gear: Mcd1Gear | null) {
  // The gilded enchantment itself comes with the item and costs nothing.
  return (gear?.enchantments ?? []).reduce((total, pick) => {
    const found = mcd1Enchantment(slot, pick?.slug);
    return pick && found
      ? total + mcd1EnchantmentCost(found.powerful, !!gear?.gilded, pick.tier)
      : total;
  }, 0);
}
export const mcd1BuildCost = (build: Mcd1Build) =>
  MCD1_GEAR_SLOTS.reduce(
    (total, slot) => total + mcd1GearCost(slot, build.gear[slot]),
    0,
  );

/** The wiki writes "X" for the number of a tier, and for damage it does not give. */
export function mcd1TierEffect(
  enchantment: Mcd1Enchantment,
  tier: Mcd1BuiltInTier,
) {
  const text = enchantment.tierText.replace(/^#\s*/, "").replace(/\.$/, "");
  const raw =
    (tier === 5 ? enchantment.tierFive : enchantment.tiers[tier - 1]) ?? "";
  const multiple = raw.match(/^(\+?)([\d.]*)X$/);
  const value = multiple ? `${multiple[1]}${multiple[2] || 1}× base` : raw;
  if (!value) return text;
  // "+X" with "+20%" must not become "++20%".
  if (/\bx\b/i.test(text))
    return text.replace(/([+-]?)\bx\b/i, (_, sign: string) =>
      /^[+-]/.test(value) ? value : `${sign}${value}`,
    );
  if (text.startsWith("%")) return `${value.replace(/%$/, "")}${text}`;
  return `${value} ${text}`.trim();
}

/** Drops items and enchantments the catalog does not know, in every variant. */
export function cleanMcd1Build(build: Mcd1Build): Mcd1Build {
  const clean = cleanEquipment(build);
  if (build.variants?.length)
    clean.variants = build.variants.map(({ id, name, ...equipment }) => {
      const { gear, artifacts, artifactPower } = cleanEquipment({
        ...build,
        ...equipment,
      });
      return { id, name, gear, artifacts, artifactPower };
    });
  return clean;
}
function cleanEquipment(build: Mcd1Build): Mcd1Build {
  const clean = emptyMcd1Build(build.id, build.name);
  for (const slot of MCD1_GEAR_SLOTS) {
    const gear = build.gear[slot];
    if (!gear || mcd1Item(gear.item)?.slot !== slot) continue;
    const known = (pick: Mcd1Pick | null) => {
      const found = mcd1Enchantment(slot, pick?.slug);
      return found && !found.exclusive ? pick : null;
    };
    const rolls = mcd1HasRolls(mcd1Item(gear.item)) && cleanMcd1Rolls(gear.rolls);
    clean.gear[slot] = {
      item: gear.item,
      ...(gear.power ? { power: gear.power } : {}),
      enchantments: gear.enchantments.map(known),
      gilded: known(gear.gilded),
      ...(rolls && { rolls }),
    };
  }
  clean.artifacts = build.artifacts.map((slug) =>
    mcd1Item(slug)?.slot === "artifact" ? slug : null,
  );
  clean.artifactPower = build.artifactPower.map((power, index) =>
    clean.artifacts[index] ? power : null,
  );
  return clean;
}
