import { describe, expect, it } from "vitest";
import { buildSearchIndex } from "../catalog/catalog.helpers";
import type { CatalogItem } from "../catalog/catalog.types";
import { createBuildCollections, BUILDS_STORAGE_KEY } from "./build.db";
import {
  activeBuild,
  filledSlots,
  pickerItems,
  resolveItem,
} from "./build.selectors";
import {
  compose,
  createBuild,
  duplicateBuild,
  emptyBuild,
  equip,
  renameBuild,
  setWorkspace,
} from "./build.service";
import { BUILD_SLOTS, type BuildSlot } from "./build.types";
import { isCompatible } from "./build.compatibility";
const item = (
  slug: string,
  category: string,
  type = category,
): CatalogItem => ({ slug, category, type, variation: slug, image: null });
const catalog = [
  item("Hammer", "melee_weapon", "hammers"),
  item("Sword", "melee_weapon", "swords"),
  item("Bow", "ranged_weapon", "bows"),
  ...["head", "torso", "legs", "feet"].map((t) => item(t, "armor", t)),
  item("Totem", "artifact"),
  item("Charm", "talisman"),
  item("Fire", "enchantment"),
  item("Ice", "enchantment"),
];
const storage = () => {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      data.set(k, v);
    },
    removeItem: (k: string) => {
      data.delete(k);
    },
  };
};
describe("local builds", () => {
  it("duplicates every slot setting, persists the copy, and edits it independently", async () => {
    const local = storage();
    let db = createBuildCollections(local);
    await db.builds.preload();
    const source = emptyBuild("Original", "original");
    source.createdAt = source.updatedAt = "2020-01-01T00:00:00.000Z";
    source.slots.melee = {
      itemSlug: "Hammer",
      power: 154,
      enchantments: ["Fire"],
      enchantmentTier: "III",
      effects: ["Attack", null, "Defense"],
      effectTiers: ["IV", null, "II"],
    };
    source.slots.talisman1 = {
      itemSlug: "Charm",
      itemTier: "II",
      enchantments: [],
      effects: [],
    };
    await db.builds.insert(source).isPersisted.promise;
    const copy = duplicateBuild(db, source.id);
    await copy.transaction.isPersisted.promise;
    expect(copy.build.id).not.toBe(source.id);
    expect(copy.build.name).toBe("Original (copy)");
    expect(copy.build.createdAt).not.toBe(source.createdAt);
    expect(copy.build.updatedAt).toBe(copy.build.createdAt);
    expect(copy.build.slots).toEqual(source.slots);
    expect(copy.build.slots.melee).not.toBe(source.slots.melee);
    await db.builds.update(copy.build.id, (build) => {
      build.slots.melee!.effects![0] = "Other";
      build.slots.melee!.effectTiers![0] = "I";
    }).isPersisted.promise;
    await db.builds.cleanup();
    db = createBuildCollections(local);
    await db.builds.preload();
    expect(db.builds.size).toBe(2);
    expect(db.builds.get(source.id)).toMatchObject(source);
    expect(db.builds.get(copy.build.id)?.slots.melee?.effects[0]).toBe("Other");
    expect(() => duplicateBuild(db, "missing")).toThrow("no longer available");
    await db.builds.cleanup();
  });
  it.each(["", " ", "A".repeat(80)])(
    "keeps copy names within the limit for %j",
    async (name) => {
      const db = createBuildCollections(storage());
      await db.builds.preload();
      const source = { ...emptyBuild(), name };
      await db.builds.insert(source).isPersisted.promise;
      const copy = duplicateBuild(db, source.id);
      await copy.transaction.isPersisted.promise;
      expect(copy.build.name.length).toBeLessThanOrEqual(80);
      expect(copy.build.name).toBe(
        `${(name.trim() || "Untitled loadout").slice(0, 73)} (copy)`,
      );
      await db.builds.cleanup();
    },
  );
  it("creates exactly 12 empty positions without catalog metadata", () => {
    const b = emptyBuild();
    expect(Object.keys(b.slots)).toEqual([...BUILD_SLOTS]);
    expect(filledSlots(b)).toBe(0);
    expect(b.name).toBe("Untitled loadout");
  });
  it.each<[BuildSlot, string]>([
    ["melee", "Hammer"],
    ["ranged", "Bow"],
    ["head", "head"],
    ["torso", "torso"],
    ["legs", "legs"],
    ["feet", "feet"],
    ["artifact1", "Totem"],
    ["artifact2", "Totem"],
    ["artifact3", "Totem"],
    ["talisman1", "Charm"],
    ["talisman2", "Charm"],
    ["talisman3", "Charm"],
  ])("filters %s by canonical category/type", (slot, slug) => {
    const matches = catalog
      .filter((i) => isCompatible(i, { kind: "item", slot }))
      .map((i) => i.slug);
    expect(matches).toContain(slug);
    expect(matches).toEqual(slot === "melee" ? ["Hammer", "Sword"] : [slug]);
  });
  it("equips, replaces, clears, and keeps enchantments attached to exact positions", () => {
    let b = compose(emptyBuild(), { kind: "item", slot: "melee" }, catalog[0]);
    b = compose(b, { kind: "item", slot: "head" }, catalog[3]);
    b = compose(b, { kind: "enchantment", slot: "head", index: 0 }, catalog[9]);
    expect(b.slots.head?.enchantments).toEqual(["Fire", null]);
    expect(b.slots.melee?.enchantments).toEqual([null, null]);
    b = compose(
      b,
      { kind: "enchantment", slot: "head", index: 0 },
      catalog[10],
    );
    expect(b.slots.head?.enchantments[0]).toBe("Ice");
    b = compose(b, { kind: "enchantment", slot: "head", index: 0 }, null);
    expect(b.slots.head?.enchantments[0]).toBeNull();
    b = compose(b, { kind: "item", slot: "melee" }, catalog[1]);
    expect(b.slots.melee?.itemSlug).toBe("Sword");
    b = compose(b, { kind: "item", slot: "melee" }, null);
    expect(b.slots.melee).toBeNull();
    expect(() =>
      compose(b, { kind: "item", slot: "head" }, catalog[0]),
    ).toThrow();
    expect(() =>
      compose(b, { kind: "enchantment", slot: "melee", index: 0 }, catalog[9]),
    ).toThrow();
    expect(() =>
      compose(b, { kind: "enchantment", slot: "head", index: 3 }, catalog[9]),
    ).toThrow();
  });
  it("offers the full compatible catalog without ownership or discovery", () => {
    const target = { kind: "item", slot: "melee" } as const;
    const index = buildSearchIndex(catalog);
    expect(pickerItems(catalog, target, "", index).map((i) => i.slug)).toEqual([
      "Hammer",
      "Sword",
    ]);
    expect(
      pickerItems(catalog, target, "HAM", index).map((i) => i.slug),
    ).toEqual(["Hammer"]);
    expect(
      pickerItems(catalog, target, "", index, "swords").map((i) => i.slug),
    ).toEqual(["Sword"]);
    expect(
      pickerItems(
        catalog,
        { kind: "enchantment", slot: "melee", index: 0 },
        "fi",
        index,
      ).map((i) => i.slug),
    ).toEqual(["Fire"]);
  });
  it("autosaves creation, switching, preferences, renaming and gear across reload", async () => {
    const local = storage();
    let db = createBuildCollections(local);
    await Promise.all([db.builds.preload(), db.preferences.preload()]);
    const a = createBuild(db, "First");
    await a.transaction.isPersisted.promise;
    const b = createBuild(db, "Second");
    await b.transaction.isPersisted.promise;
    await setWorkspace(db, { activeId: a.build.id }).isPersisted.promise;
    await equip(db, a.build.id, { kind: "item", slot: "melee" }, catalog[0])
      .isPersisted.promise;
    await equip(
      db,
      a.build.id,
      { kind: "enchantment", slot: "melee", index: 0 },
      catalog[9],
    ).isPersisted.promise;
    await renameBuild(db, a.build.id, "Renamed").isPersisted.promise;
    await db.builds.cleanup();
    await db.preferences.cleanup();
    db = createBuildCollections(local);
    await Promise.all([db.builds.preload(), db.preferences.preload()]);
    const saved = activeBuild(
      [...db.builds.values()],
      db.preferences.get("workspace")?.activeId,
    )!;
    expect(saved.name).toBe("Renamed");
    expect(saved.slots.melee?.enchantments[0]).toBe("Fire");
    await setWorkspace(db, { activeId: b.build.id }).isPersisted.promise;
    expect(
      activeBuild(
        [...db.builds.values()],
        db.preferences.get("workspace")?.activeId,
      )?.name,
    ).toBe("Second");
    expect(resolveItem(saved.slots.melee!.itemSlug, new Map())).toBeUndefined();
    expect(filledSlots(saved)).toBe(1);
    expect(local.getItem(BUILDS_STORAGE_KEY)).not.toContain("variation");
    await db.builds.cleanup();
    await db.preferences.cleanup();
  });
  it("preserves corrupt saved data rather than replacing it", () => {
    const local = storage();
    local.setItem(BUILDS_STORAGE_KEY, "broken");
    expect(() => createBuildCollections(local)).toThrow("preserved");
    expect(local.getItem(BUILDS_STORAGE_KEY)).toBe("broken");
  });
});
