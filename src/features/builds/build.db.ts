import {
  createCollection,
  localStorageCollectionOptions,
} from "@tanstack/react-db";
import { z } from "zod";
import {
  buildSchema,
  buildPreferenceSchema,
  equippedSchema,
  BUILD_SLOTS,
  isGearSlot,
  supportsEffects,
  EFFECT_COUNT,
} from "./build.types";
type LocalStorageAdapter = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export const LEGACY_BUILDS_STORAGE_KEY = "mddex.builds.v1";
export const PREVIOUS_BUILDS_STORAGE_KEY = "mddex.builds.v2";
export const BUILDS_STORAGE_KEY = "mddex.builds.v3";
export const BUILD_PREFERENCES_KEY = "mddex.build-preferences.v1";
function validateSaved(
  storage: LocalStorageAdapter,
  key: string,
  schema: z.ZodType,
) {
  const value = storage.getItem(key);
  if (value === null) return;
  try {
    z.record(
      z.string(),
      z.object({ versionKey: z.string(), data: schema }),
    ).parse(JSON.parse(value));
  } catch {
    throw new Error(
      "Saved loadout data is unreadable. It has been preserved; restore a valid backup before editing.",
    );
  }
}
function migrateBuilds(storage: LocalStorageAdapter) {
  if (storage.getItem(BUILDS_STORAGE_KEY) !== null) return;
  const previous = storage.getItem(PREVIOUS_BUILDS_STORAGE_KEY);
  const legacy = previous ?? storage.getItem(LEGACY_BUILDS_STORAGE_KEY);
  if (legacy === null) return;
  const legacyBuildSchema = buildSchema.extend({
    slots: z.record(
      z.enum(BUILD_SLOTS),
      equippedSchema
        .extend({
          enchantments: z.array(z.string().min(1).nullable()).max(3),
          effects: z.array(z.string().min(1).nullable()).max(3).default([]),
        })
        .nullable(),
    ),
  });
  let migrated: string;
  try {
    const saved = z
      .record(
        z.string(),
        z.object({ versionKey: z.string(), data: legacyBuildSchema }),
      )
      .parse(JSON.parse(legacy));
    for (const record of Object.values(saved)) {
      for (const slot of BUILD_SLOTS) {
        const equipped = record.data.slots[slot];
        if (!equipped) continue;
        equipped.enchantments = isGearSlot(slot)
          ? [equipped.enchantments.find((slug) => slug !== null) ?? null]
          : [];
        equipped.effects = supportsEffects(slot)
          ? Array.from({ length: EFFECT_COUNT }, (_, index) =>
              previous !== null ? (equipped.effects[index] ?? null) : null,
            )
          : [];
      }
      buildSchema.parse(record.data);
    }
    migrated = JSON.stringify(saved);
  } catch {
    throw new Error(
      "Saved loadout data is unreadable. It has been preserved; restore a valid backup before editing.",
    );
  }
  storage.setItem(BUILDS_STORAGE_KEY, migrated);
}
function compactEffectList(
  effects: (string | null)[],
  effectTiers?: (string | null)[],
) {
  if (effects.length <= EFFECT_COUNT && (!effectTiers || effectTiers.length <= EFFECT_COUNT)) {
    return null;
  }
  const nextEffects = effects.slice(0, EFFECT_COUNT);
  const nextTiers = effectTiers ? effectTiers.slice(0, EFFECT_COUNT) : undefined;
  for (let index = EFFECT_COUNT; index < effects.length; index++) {
    const extra = effects[index];
    if (!extra) continue;
    const empty = nextEffects.indexOf(null);
    if (empty !== -1) {
      nextEffects[empty] = extra;
      if (nextTiers) nextTiers[empty] = effectTiers?.[index] ?? null;
    }
  }
  return { effects: nextEffects, effectTiers: nextTiers };
}
function normalizeSavedEffectCounts(storage: LocalStorageAdapter) {
  const raw = storage.getItem(BUILDS_STORAGE_KEY);
  if (raw === null) return;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
    let changed = false;
    const normalizeSlots = (slots: unknown) => {
      if (!slots || typeof slots !== "object" || Array.isArray(slots)) return;
      for (const equipped of Object.values(slots as Record<string, unknown>)) {
        if (!equipped || typeof equipped !== "object" || Array.isArray(equipped))
          continue;
        const gear = equipped as {
          effects?: (string | null)[];
          effectTiers?: (string | null)[];
        };
        if (!Array.isArray(gear.effects)) continue;
        const compacted = compactEffectList(gear.effects, gear.effectTiers);
        if (compacted) {
          gear.effects = compacted.effects;
          if (compacted.effectTiers) gear.effectTiers = compacted.effectTiers;
          changed = true;
        }
      }
    };
    for (const record of Object.values(parsed as Record<string, unknown>)) {
      if (!record || typeof record !== "object" || Array.isArray(record))
        continue;
      const data = (record as { data?: { slots?: unknown; variants?: unknown[] } })
        .data;
      if (!data) continue;
      normalizeSlots(data.slots);
      if (Array.isArray(data.variants)) {
        for (const variant of data.variants) {
          if (variant && typeof variant === "object" && "slots" in variant) {
            normalizeSlots((variant as { slots?: unknown }).slots);
          }
        }
      }
    }
    if (changed) storage.setItem(BUILDS_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Let validateSaved report unreadable data without mutating it.
  }
}
export function createBuildCollections(storage: LocalStorageAdapter) {
  validateSaved(storage, BUILD_PREFERENCES_KEY, buildPreferenceSchema);
  migrateBuilds(storage);
  normalizeSavedEffectCounts(storage);
  validateSaved(storage, BUILDS_STORAGE_KEY, buildSchema);
  validateSaved(storage, BUILD_PREFERENCES_KEY, buildPreferenceSchema);
  return {
    builds: createCollection(
      localStorageCollectionOptions({
        id: "mddex-builds",
        storageKey: BUILDS_STORAGE_KEY,
        storage,
        schema: buildSchema,
        getKey: (b) => b.id,
      }),
    ),
    preferences: createCollection(
      localStorageCollectionOptions({
        id: "mddex-build-preferences",
        storageKey: BUILD_PREFERENCES_KEY,
        storage,
        schema: buildPreferenceSchema,
        getKey: (p) => p.id,
      }),
    ),
  };
}
export type BuildCollections = ReturnType<typeof createBuildCollections>;
let browser: BuildCollections | undefined;
export const getBuildCollections = () =>
  (browser ??= createBuildCollections(window.localStorage));
