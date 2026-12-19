import { z } from "zod";
export const GEAR_SLOTS = [
  "melee",
  "ranged",
  "head",
  "torso",
  "legs",
  "feet",
] as const;
export const BUILD_SLOTS = [
  ...GEAR_SLOTS,
  "artifact1",
  "artifact2",
  "artifact3",
  "talisman1",
  "talisman2",
  "talisman3",
] as const;
export type GearSlot = (typeof GEAR_SLOTS)[number];
export type BuildSlot = (typeof BUILD_SLOTS)[number];
export const ENCHANTMENT_COUNT = 2;
export const EFFECT_COUNT = 3;
export const modifierTierSchema = z.enum(["I", "II", "III", "IV"]);
export type ModifierTier = z.infer<typeof modifierTierSchema>;
export const MAX_ITEM_POWER = 154;
export const itemPowerSchema = z.number().int().min(1).max(MAX_ITEM_POWER);
export const equippedSchema = z.object({
  itemSlug: z.string().min(1),
  power: itemPowerSchema.optional(),
  enchantments: z.array(z.string().min(1).nullable()).max(ENCHANTMENT_COUNT),
  effects: z.array(z.string().min(1).nullable()).max(EFFECT_COUNT).default([]),
  effectTiers: z
    .array(modifierTierSchema.nullable())
    .max(EFFECT_COUNT)
    .optional(),
  enchantmentTier: modifierTierSchema.nullable().optional(),
  enchantmentTiers: z
    .array(modifierTierSchema.nullable())
    .max(ENCHANTMENT_COUNT)
    .optional(),
  itemTier: modifierTierSchema.optional(),
});
export type EquippedGear = z.infer<typeof equippedSchema>;
export function enchantmentTierAt(
  gear: Pick<EquippedGear, "enchantmentTier" | "enchantmentTiers"> | null | undefined,
  index: number,
): ModifierTier | null | undefined {
  if (!gear) return undefined;
  const fromArray = gear.enchantmentTiers?.[index];
  if (fromArray !== undefined) return fromArray;
  return index === 0 ? gear.enchantmentTier : undefined;
}
export const MAX_BUILD_VARIANTS = 8;
export const buildVariantSchema = z.object({
  id: z.string().min(1),
  name: z.string().max(80),
  slots: z.record(z.enum(BUILD_SLOTS), equippedSchema.nullable()),
});
export const buildSchema = z.object({
  id: z.string().min(1),
  name: z.string().max(80),
  variants: z
    .array(buildVariantSchema)
    .max(MAX_BUILD_VARIANTS - 1)
    .refine(
      (entries) =>
        entries.every((entry) => entry.id !== "base") &&
        new Set(entries.map((entry) => entry.id)).size === entries.length,
      "Variant IDs must be unique",
    )
    .optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  slots: z.record(z.enum(BUILD_SLOTS), equippedSchema.nullable()),
});
export type Build = z.infer<typeof buildSchema>;
export type BuildTarget =
  | { kind: "item"; slot: BuildSlot }
  | { kind: "enchantment"; slot: GearSlot; index: number }
  | { kind: "effect"; slot: BuildSlot; index: number };
export const buildPreferenceSchema = z.object({
  id: z.literal("workspace"),
  activeId: z.string().nullable(),
  hideCompatibilityWarnings: z.boolean().optional(),
  showGildedSlots: z.boolean().optional(),
  showRefinedSlots: z.boolean().optional(),
});
export const isGearSlot = (slot: BuildSlot): slot is GearSlot =>
  (GEAR_SLOTS as readonly string[]).includes(slot);

export const supportsEffects = (slot: BuildSlot) =>
  !slot.startsWith("talisman");

export const supportsItemPower = (slot: BuildSlot) =>
  !slot.startsWith("talisman");

/**
 * Gear briefly had 4 effect slots. Builds saved or posted then keep working:
 * the 4th effect moves into the first empty slot of the current 3.
 * Returns the same value when nothing needs to change.
 */
export function normalizeLegacyEffectCounts(build: unknown): unknown {
  const isObject = (value: unknown): value is Record<string, unknown> =>
    !!value && typeof value === "object" && !Array.isArray(value);
  const normalizeGear = (gear: unknown): unknown => {
    if (!isObject(gear) || !Array.isArray(gear.effects)) return gear;
    const effects = gear.effects as unknown[];
    const tiers = Array.isArray(gear.effectTiers)
      ? (gear.effectTiers as unknown[])
      : undefined;
    if (effects.length <= EFFECT_COUNT && (tiers?.length ?? 0) <= EFFECT_COUNT)
      return gear;
    const nextEffects = effects.slice(0, EFFECT_COUNT);
    const nextTiers = tiers?.slice(0, EFFECT_COUNT);
    for (let index = EFFECT_COUNT; index < effects.length; index++) {
      const extra = effects[index];
      if (!extra) continue;
      const empty = nextEffects.findIndex((effect) => !effect);
      if (empty === -1) continue;
      nextEffects[empty] = extra;
      if (nextTiers) nextTiers[empty] = tiers?.[index] ?? null;
    }
    return {
      ...gear,
      effects: nextEffects,
      ...(nextTiers ? { effectTiers: nextTiers } : {}),
    };
  };
  const normalizeSlots = (slots: unknown): unknown => {
    if (!isObject(slots)) return slots;
    let changed = false;
    const next: Record<string, unknown> = {};
    for (const [slot, gear] of Object.entries(slots)) {
      next[slot] = normalizeGear(gear);
      if (next[slot] !== gear) changed = true;
    }
    return changed ? next : slots;
  };
  if (!isObject(build)) return build;
  const slots = normalizeSlots(build.slots);
  const variants = Array.isArray(build.variants)
    ? build.variants.map((variant: unknown) => {
        if (!isObject(variant)) return variant;
        const variantSlots = normalizeSlots(variant.slots);
        return variantSlots === variant.slots
          ? variant
          : { ...variant, slots: variantSlots };
      })
    : build.variants;
  const variantsChanged =
    Array.isArray(build.variants) &&
    (variants as unknown[]).some(
      (variant, index) => variant !== (build.variants as unknown[])[index],
    );
  if (slots === build.slots && !variantsChanged) return build;
  return { ...build, slots, ...(variantsChanged ? { variants } : {}) };
}
