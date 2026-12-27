import type { Mcd1Item } from "./mcd1.build";

/** https://minecraft.wiki/w/Dungeons:Item */
export const MCD1_MAX_POWER = 263;
export const mcd1MaxPower = (slot: Mcd1Item["slot"]) =>
  slot === "artifact" ? 256 : MCD1_MAX_POWER;

/** Values at power 1; tools/mcd1/import.mjs takes them from the wiki. */
export type Mcd1PowerScale =
  | { kind: "damage" | "healing"; min: number; max: number; times?: number }
  | { kind: "duration"; base: number; perLevel: number };

/**
 * How many times stronger an item is than at power 1. The game does not show its
 * formula. This one is fitted to the wiki's damage and health tables, and to three
 * items at power 263 in the game's inventory: youtube.com/watch?v=xwu7Ofu8QtY
 */
export const mcd1PowerCurve = (power: number) => 1.4695 * 1.0412 ** power - 0.5301;
/** Every armor gives the same health: https://minecraft.wiki/w/Dungeons:Armor */
export const mcd1ArmorHealth = (power: number) =>
  Math.max(0, 50 * (mcd1PowerCurve(power) - 1));

const compact = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumSignificantDigits: 3,
});
/** Three digits at most: the estimate is no more exact than that. */
export const mcd1Rounded = (value: number) => compact.format(value);

const range = (scale: Exclude<Mcd1PowerScale, { kind: "duration" }>, power: number) => {
  const [low, high] = [scale.min, scale.max].map((value) =>
    mcd1Rounded(value * mcd1PowerCurve(power)),
  );
  // Below 5% apart it is the game's random roll, not weaker and stronger hits.
  const text = scale.max / scale.min < 1.05 || low === high ? low : `${low}–${high}`;
  return scale.times ? `${text} ×${scale.times}` : text;
};

/** The headline number of an item, or undefined without a power or wiki numbers. */
export function mcd1PowerText(item: Mcd1Item, power?: number): string | undefined {
  if (!power) return undefined;
  if (item.slot === "armor") return `≈ ${mcd1Rounded(mcd1ArmorHealth(power))} health`;
  if (item.slot === "artifact" || !item.power || item.power.kind === "duration")
    return undefined;
  return `≈ ${range(item.power, power)} damage per ${item.slot === "melee" ? "hit" : "shot"}`;
}

/** The wiki writes "X" where the number depends on item power. */
export function mcd1PropertyText(item: Mcd1Item, text: string, power?: number) {
  if (!/\bX\b/.test(text)) return text;
  const scale = power ? item.power : undefined;
  if (scale?.kind === "duration" && /duration/.test(text))
    return text.replace("X", `≈ ${(scale.base + scale.perLevel * power!).toFixed(1)}`);
  if (scale && scale.kind !== "duration" && /damage|healed/.test(text))
    return text.replace("X", `≈ ${range(scale, power!)}`);
  const rest = text.replace(/^\+?X%?\s*(seconds? )?/, "");
  return /^x\d/.test(rest) ? rest.replace("x", "×") : rest[0]!.toUpperCase() + rest.slice(1);
}
