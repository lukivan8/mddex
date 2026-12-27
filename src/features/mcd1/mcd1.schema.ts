import { z } from "zod";
import { MAX_BUILD_VARIANTS } from "../builds/build.types";
import { MCD1_MAX_POWER } from "./mcd1.power";

/**
 * The shape of builds for the first Minecraft Dungeons, separate from the MCD2
 * build model on purpose. Keep the catalog out of this file: community pages of
 * both games load it.
 */
export const MCD1_GEAR_SLOTS = ["melee", "ranged", "armor"] as const;
export type Mcd1GearSlot = (typeof MCD1_GEAR_SLOTS)[number];
export const MCD1_ENCHANTMENT_COUNT = 3;
export const MCD1_ARTIFACT_COUNT = 3;
export const MCD1_ROLL_COUNT = 3;

const tierSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export type Mcd1Tier = z.infer<typeof tierSchema>;
const pickSchema = z.object({ slug: z.string().min(1).max(80), tier: tierSchema });
export type Mcd1Pick = z.infer<typeof pickSchema>;
const powerSchema = z.number().int().min(1).max(MCD1_MAX_POWER);
const gearSchema = z.object({
  item: z.string().min(1).max(80),
  /** Optional: a build is complete without it. */
  power: powerSchema.optional(),
  enchantments: z.array(pickSchema.nullable()).length(MCD1_ENCHANTMENT_COUNT),
  gilded: pickSchema.nullable(),
  /** Mystery Armor only: two effects and a drawback, by slug. */
  rolls: z.array(z.string().min(1).max(80).nullable()).length(MCD1_ROLL_COUNT).optional(),
});
export type Mcd1Gear = z.infer<typeof gearSchema>;
/** What one loadout wears; every variant has its own. */
const equipment = {
  gear: z.object({
    melee: gearSchema.nullable(),
    armor: gearSchema.nullable(),
    ranged: gearSchema.nullable(),
  }),
  artifacts: z
    .array(z.string().min(1).max(80).nullable())
    .length(MCD1_ARTIFACT_COUNT),
  artifactPower: z
    .array(powerSchema.nullable())
    .length(MCD1_ARTIFACT_COUNT)
    .default(() => Array.from({ length: MCD1_ARTIFACT_COUNT }, () => null)),
};
const variantSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().max(80),
  ...equipment,
});
export type Mcd1Variant = z.infer<typeof variantSchema>;
export const mcd1BuildSchema = z.object({
  id: z.string().min(1),
  name: z.string().max(80),
  updatedAt: z.string().default(() => new Date().toISOString()),
  ...equipment,
  /** The build itself is variant I, like in the MCD2 build maker. */
  variants: z
    .array(variantSchema)
    .max(MAX_BUILD_VARIANTS - 1)
    .refine(
      (entries) =>
        entries.every((entry) => entry.id !== "base") &&
        new Set(entries.map((entry) => entry.id)).size === entries.length,
      "Variant IDs must be unique",
    )
    .optional(),
});
export type Mcd1Build = z.infer<typeof mcd1BuildSchema>;
