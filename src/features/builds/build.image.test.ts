import { describe, expect, it } from "vitest";
import type { CatalogItem } from "../catalog/catalog.types";
import { sharePreview } from "../sharing/share-preview";
import { buildImageSections, wrapText } from "./build.image";
import { emptyBuild } from "./build.service";

const item = (
  slug: string,
  category: string,
  extra: Partial<CatalogItem> = {},
) =>
  ({
    slug,
    category,
    type: "",
    variation: slug.toUpperCase(),
    image: `https://cdn.test/${slug}.png`,
    ...extra,
  }) as CatalogItem;
const tiers = { tiers: ["I", "II", "III"].map((tier) => ({ tier, text: "" })) };
const catalog = new Map(
  [
    item("sword", "melee_weapon"),
    item("bow", "ranged_weapon", { image: null }),
    item("horn", "artifact"),
    item("sharp", "enchantment", { game_data: tiers }),
    item("leech", "gear_effect", { game_data: tiers }),
  ].map((entry) => [entry.slug, entry]),
);
const sample = () => {
  const build = emptyBuild("Crit rogue");
  build.slots.melee = {
    itemSlug: "sword",
    power: 120,
    enchantments: [null, "sharp"],
    enchantmentTiers: [null, "II"],
    effects: ["leech", null, null],
    effectTiers: ["I", null, null],
  };
  build.slots.ranged = { itemSlug: "gone", enchantments: [], effects: [] };
  build.slots.artifact2 = { itemSlug: "horn", enchantments: [], effects: [] };
  return build;
};

describe("build image", () => {
  it("lists filled slots with chosen tiers and skips empty sections", () => {
    const sections = buildImageSections(sample(), catalog);
    expect(sections.map((section) => section.label)).toEqual([
      "Weapons",
      "Artifacts",
    ]);
    const [sword, missing] = sections[0].cards;
    expect(sword).toMatchObject({
      name: "SWORD",
      power: 120,
      modifiers: [
        { name: "SHARP", tier: "II", tone: "special" },
        { name: "LEECH", tier: "I", tone: "effect" },
      ],
    });
    expect(missing.name).toBe("Unavailable item");
  });
  it("wraps text and marks what was cut", () => {
    const wrap = (value: string, lines: number) =>
      wrapText(value, 10, lines, (text) => text.length);
    expect(wrap("short", 2)).toEqual(["short"]);
    expect(wrap("the quick brown", 2)).toEqual(["the quick", "brown"]);
    expect(wrap("the quick brown fox jumps", 2)).toEqual([
      "the quick",
      "brown fox…",
    ]);
    expect(wrap("unbreakableword", 1)).toEqual(["unbreakab…"]);
  });
});

describe("shared link preview", () => {
  it("names the build and its key gear with one icon", () => {
    const build = sample();
    build.slots.ranged!.itemSlug = "bow";
    expect(sharePreview(build, catalog)).toEqual({
      title: "Crit rogue",
      description: "SWORD + BOW · HORN",
      image: "https://cdn.test/sword.png",
    });
  });
  it("keeps the default preview for an empty build", () => {
    expect(sharePreview(emptyBuild("Empty"), catalog)).toBeUndefined();
  });
});
