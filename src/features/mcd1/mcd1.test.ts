import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import {
  cleanMcd1Build,
  emptyMcd1Build,
  mcd1BuildSchema,
  setMcd1Roll,
  enchantMcd1Gear,
  mcd1BuildIssues,
  nextMcd1Item,
  nextMcd1Target,
  equipMcd1Gear,
  mcd1BuildCost,
  mcd1Enchantment,
  mcd1EnchantmentCost,
  mcd1Enchantments,
  mcd1Items,
  mcd1Item,
  mcd1ItemPower,
  mcd1TierEffect,
  setMcd1Artifact,
  setMcd1ItemPower,
} from "./mcd1.build";
import { decodeMcd1Link, describeMcd1Link, encodeMcd1Link } from "./mcd1.link";
import {
  addMcd1Variant,
  removeMcd1Variant,
  selectMcd1Variant,
  updateMcd1Variant,
} from "./mcd1.variants";
import { mcd1ImageSections } from "./Mcd1Sharing";
import { mcd1Entry, mcd1ComboDamage, mcd1ComboTime, mcd1ItemDetails } from "./mcd1.details";
import { builtInMcd1, mcd1Catalog, mcd1CatalogEntry, mcd1CategoryTotals, mcd1EnchantmentEntries } from "./mcd1.catalog";
import { MCD1_ROLLS } from "./mcd1.mystery";
import { mcd1Survival } from "./mcd1.survival";
import {
  mcd1ArmorHealth,
  mcd1PowerCurve,
  mcd1PowerText,
  mcd1PropertyText,
} from "./mcd1.power";
import { activeMcd1Build, createMcd1Store, MCD1_STORAGE_KEY } from "./mcd1.store";

const melee = (item: string) => equipMcd1Gear(emptyMcd1Build("a", "Тест"), "melee", item);
const picks = (build: ReturnType<typeof melee>) =>
  build.gear.melee?.enchantments.map((pick) => pick?.slug ?? null);

describe("MCD1 catalog", () => {
  it("has artwork, a source and known built-in enchantments", () => {
    for (const entry of [...mcd1Items, ...mcd1Enchantments]) {
      if (entry.image) expect(existsSync(`public${entry.image}`), entry.image).toBe(true);
      expect(entry.source_url).toMatch(/^https:\/\/minecraft\.wiki\/w\//);
    }
    for (const item of mcd1Items)
      for (const slug of item.builtIn)
        expect(item.slot !== "artifact" && mcd1Enchantment(item.slot, slug), slug).toBeTruthy();
    for (const entry of mcd1Enchantments)
      expect(entry.exclusive || (entry.tiers.every(Boolean) && entry.tiers.length === 3), entry.slug).toBe(true);
    const keys = mcd1Enchantments.map((entry) => `${entry.slot}/${entry.slug}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("MCD1 built-in tiers", () => {
  const builtIn = (slug: string) =>
    builtInMcd1(mcd1Item(slug)!).map((entry) => [entry.slug, entry.tier, mcd1TierEffect(entry, entry.tier)]);
  it("are tier I unless the item says otherwise", () => {
    expect(builtIn("frost-armor")).toEqual([["chilling", 2, "-40% move and attack speed for nearby mobs"]]);
    expect(builtIn("nautical-crossbow")).toEqual([["piercing", 3, "Every arrow pierces through mobs"]]);
    expect(builtIn("guardian-bow")).toEqual([["supercharge", 2, "+30% damage on charged shots, more pushback"]]);
    for (const { slug } of mcd1Items.filter(({ family }) => family === "Trickbow"))
      expect(builtIn(slug)[0]).toEqual(["ricochet", 5, "100% chance to bounce off mobs"]);
    expect(builtIn("the-slicer")).toEqual([["piercing", 1, "Every 3rd arrow pierces through mobs"]]);
  });
  it("name an enchantment the item has, with a known effect", () => {
    for (const item of mcd1Items)
      for (const [slug, tier] of Object.entries(item.builtInTiers ?? {})) {
        expect(item.builtIn, item.slug).toContain(slug);
        const found = item.slot !== "artifact" && mcd1Enchantment(item.slot, slug);
        expect(found && (tier === 5 ? found.tierFive : found.tiers[tier - 1]), item.slug).toBeTruthy();
      }
  });
  it("show on the shared image", () => {
    const build = equipMcd1Gear(emptyMcd1Build("a"), "ranged", "trickbow");
    expect(JSON.stringify(mcd1ImageSections(build))).toContain('"name":"Ricochet","tier":"V"');
  });
});

describe("MCD1 builds", () => {
  it("costs what the wiki table says", () => {
    expect([1, 2, 3].map((tier) => mcd1EnchantmentCost(false, false, tier as 1))).toEqual([1, 3, 6]);
    expect(mcd1EnchantmentCost(true, false, 3)).toBe(9);
    expect(mcd1EnchantmentCost(false, true, 3)).toBe(9);
    expect(mcd1EnchantmentCost(true, true, 3)).toBe(12);
    let build = enchantMcd1Gear(melee("sword"), "melee", 0, { slug: "sharpness", tier: 3 });
    expect(mcd1BuildCost(build)).toBe(6);
    build = enchantMcd1Gear(build, "melee", "gilded", { slug: "echo", tier: 3 });
    expect(mcd1BuildCost(build)).toBe(9);
  });
  it("repeats only stackable enchantments, counting the gilded slot", () => {
    let build = melee("sword");
    for (const index of [0, 1])
      build = enchantMcd1Gear(build, "melee", index, { slug: "sharpness", tier: 3 });
    expect(picks(build)).toEqual(["sharpness", "sharpness", null]);
    build = enchantMcd1Gear(build, "melee", "gilded", { slug: "echo", tier: 1 });
    build = enchantMcd1Gear(build, "melee", 2, { slug: "echo", tier: 1 });
    expect(picks(build)).toEqual(["sharpness", "sharpness", null]);
  });
  it("keeps enchantments when the item changes and lists what no longer fits", () => {
    let build = enchantMcd1Gear(melee("soul-knife"), "melee", 0, { slug: "anima-conduit", tier: 2 });
    build = enchantMcd1Gear(build, "melee", 1, { slug: "critical-hit", tier: 2 });
    build = enchantMcd1Gear(build, "melee", 2, { slug: "sharpness", tier: 2 });
    expect(picks(build)).toEqual(["anima-conduit", "critical-hit", "sharpness"]);
    expect(mcd1BuildIssues(build)).toEqual([]);
    const changed = equipMcd1Gear(build, "melee", "hawkbrand");
    expect(picks(changed)).toEqual(picks(build));
    expect(mcd1BuildIssues(changed)).toEqual([
      "Anima Conduit on Hawkbrand: needs soul gear",
      "Critical Hit on Hawkbrand: already built in",
    ]);
  });
  it("never lets a built-in-only enchantment be picked", () => {
    const build = enchantMcd1Gear(melee("sword"), "melee", 0, { slug: "rushdown", tier: 1 });
    expect(picks(build)).toEqual([null, null, null]);
  });
  it("walks through the empty slots of an item, then stops", () => {
    let build = melee("sword");
    const at = (index: number) => ({ kind: "enchantment", slot: "melee", index }) as const;
    const gilded = { kind: "gilded", slot: "melee" } as const;
    expect(nextMcd1Target(build, { kind: "gear", slot: "melee" })).toEqual(at(0));
    build = enchantMcd1Gear(build, "melee", 1, { slug: "sharpness", tier: 3 });
    expect(nextMcd1Target(build, at(0))).toEqual(at(2));
    build = enchantMcd1Gear(build, "melee", 2, { slug: "echo", tier: 3 });
    expect(nextMcd1Target(build, at(2))).toEqual(gilded);
    build = enchantMcd1Gear(build, "melee", "gilded", { slug: "chains", tier: 3 });
    expect(nextMcd1Target(build, gilded)).toEqual(at(0));
    build = enchantMcd1Gear(build, "melee", 0, { slug: "looting", tier: 3 });
    expect(nextMcd1Target(build, at(0))).toBeUndefined();
    expect(nextMcd1Item(gilded)).toEqual({ kind: "gear", slot: "ranged" });
    expect(nextMcd1Item({ kind: "gear", slot: "armor" })).toEqual({ kind: "artifact", index: 0 });
  });
  it("round-trips a link and removes what the catalog does not know", () => {
    let build = enchantMcd1Gear(melee("sword"), "melee", 0, { slug: "sharpness", tier: 3 });
    build = setMcd1Artifact(build, 1, "harvester");
    expect(decodeMcd1Link(encodeMcd1Link(build))).toEqual({ ...build, id: "shared", updatedAt: expect.any(String) });
    const bad = {
      ...build,
      gear: {
        ...build.gear,
        armor: { item: "sword", enchantments: [null, null, null], gilded: null },
        melee: { ...build.gear.melee!, gilded: { slug: "made-up", tier: 1 as const } },
      },
      artifacts: ["bow", "harvester", "nope"],
    };
    expect(decodeMcd1Link(encodeMcd1Link(bad))).toEqual({ ...build, id: "shared", updatedAt: expect.any(String) });
    const code = encodeMcd1Link(build);
    for (const token of ["", "1.", "!!!", code.slice(0, -1), code.slice(1), `${code}A`, code.replace(/.$/, code.endsWith("A") ? "Q" : "A")])
      expect(() => decodeMcd1Link(token), token).toThrow("not valid");
  });
});

describe("MCD1 links", () => {
  it("fits a full build with its name in a short code", () => {
    let build = { ...melee("masters-katana"), name: "Favourite" };
    build = equipMcd1Gear(equipMcd1Gear(build, "ranged", "soul-hunter-crossbow"), "armor", "full-metal-armor");
    for (const [slot, slugs] of [["melee", ["exploding", "unchanting", "leeching", "void-strike"]], ["ranged", ["looting", "anima-conduit", "looting"]], ["armor", ["death-barter", "life-boost", "cool-down", "chilling"]]] as const)
      slugs.forEach((slug, index) => {
        if (mcd1Enchantment(slot, slug)) build = enchantMcd1Gear(build, slot, index === 3 ? "gilded" : index, { slug, tier: 3 });
      });
    ["gong-of-weakening", "death-cap-mushroom", "iron-hide-amulet"].forEach((slug, index) => (build = setMcd1Artifact(build, index, slug)));
    const code = encodeMcd1Link(build);
    expect(code.length).toBeLessThan(60);
    expect(code).toMatch(/^[\w-]+$/);
    expect(decodeMcd1Link(code)).toEqual({ ...build, id: "shared", updatedAt: expect.any(String) });
    expect(describeMcd1Link(code)).toMatchObject({ title: "Favourite · Minecraft Dungeons 1", description: expect.stringContaining("Master's Katana: Exploding, Unchanting, Leeching, Void Strike | ") });
    expect(describeMcd1Link("nope")).toBeUndefined();
    // The numbers The Dungeon Fish gives for this build: 77% with the amulet, 86% with the gong too.
    expect(mcd1Survival(setMcd1Artifact(build, 0, null)).active).toBe(77);
    const survival = mcd1Survival(build);
    expect(survival).toMatchObject({ always: 55, active: 86, activeEstimated: true });
    expect(survival.healing.map(({ name }) => name)).toEqual(["Leeching", "Anima Conduit"]);
    expect(survival.defence.map(({ name }) => name)).toEqual(["Death Barter", "Life Boost", "Chilling"]);
  });
  it("numbers every entry once and within the link format", () => {
    for (const [list, limit] of [[mcd1Items, 1023], [mcd1Enchantments, 255]] as const) {
      const ids = list.map(({ id }) => id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(Math.min(...ids)).toBe(1);
      expect(Math.max(...ids)).toBeLessThanOrEqual(limit);
    }
  });
  it("still opens a published code", () => {
    // Never change this code: if it fails, links people already shared are broken.
    expect(decodeMcd1Link("E5L7GcAEUSgAQkAAAAAAAN4AAE9sZCBsaW5rxg")).toMatchObject({ name: "Old link", gear: { melee: { item: "hawkbrand", power: 251, enchantments: [{ slug: "sharpness", tier: 3 }, null, { slug: "leeching", tier: 1 }], gilded: { slug: "looting", tier: 2 } }, armor: { item: "wolf-armor" }, ranged: null }, artifacts: [null, "harvester", null] });
  });
});

describe("Mystery Armor", () => {
  const mystery = (...slugs: (string | null)[]) =>
    slugs.reduce(
      (build, slug, index) => setMcd1Roll(build, index, slug),
      equipMcd1Gear(emptyMcd1Build("a", "Roll"), "armor", "mystery-armor"),
    );
  const rolls = (build: ReturnType<typeof mystery>) => build.gear.armor?.rolls;
  it("takes two different effects and a drawback, each in its place", () => {
    const build = mystery("damage-reduction", "negate-hits", "slower");
    expect(rolls(build)).toEqual(["damage-reduction", "negate-hits", "slower"]);
    expect(rolls(mystery("slower", "negate-hits", "negate-hits"))).toEqual([null, "negate-hits", null]);
    expect(rolls(mystery("negate-hits", "negate-hits"))).toEqual(["negate-hits", null, null]);
    expect(rolls(setMcd1Roll(mystery("negate-hits"), 0, null))).toBeUndefined();
    expect(rolls(equipMcd1Gear(build, "armor", "mystery-armor"))).toEqual(rolls(build));
    expect(rolls(equipMcd1Gear(build, "armor", "wolf-armor"))).toBeUndefined();
  });
  it("counts what it rolled", () => {
    expect(mcd1Survival(mystery("damage-reduction", "negate-hits")).always).toBe(55);
    const { healing, defence } = mcd1Survival(mystery("life-steal-aura", "environmental-reduction"));
    expect(healing.map(({ name }) => name)).toEqual(["6% life steal aura"]);
    expect(defence.map(({ name }) => name)).toEqual(["75% environmental damage reduction"]);
    expect(JSON.stringify(mcd1ImageSections(mystery("faster-roll")))).toContain("50% faster roll");
    expect(mcd1ImageSections(mystery("faster-roll", null, "slower"))[0]?.cards[0]?.modifiers.map(({ tone }) => tone)).toEqual(["bonus", "drawback"]);
  });
  it("accepts soul enchantments unless both effects rule them out", () => {
    const soul = (build: ReturnType<typeof mystery>) =>
      mcd1BuildIssues(enchantMcd1Gear(build, "armor", 0, { slug: "soul-speed", tier: 1 })).length === 0 &&
      !!enchantMcd1Gear(build, "armor", 0, { slug: "soul-speed", tier: 1 }).gear.armor?.enchantments[0];
    expect(mcd1Enchantment("armor", "soul-speed")?.soul).toBe(true);
    expect([mystery(), mystery("faster-roll"), mystery("faster-roll", "souls-gathered"), mystery("faster-roll", "arrows")].map(soul)).toEqual([true, true, true, false]);
  });
  it("asks for both effects before the enchantments, never for a drawback", () => {
    expect(nextMcd1Target(mystery(), { kind: "gear", slot: "armor" })).toEqual({ kind: "roll", slot: "armor", index: 0 });
    const build = mystery("arrows", "faster-roll");
    expect(nextMcd1Target(build, { kind: "roll", slot: "armor", index: 1 })).toEqual({ kind: "enchantment", slot: "armor", index: 0 });
  });
  it("travels in links, alone and in variants, and leaves other links as they were", () => {
    const build = mystery("damage-reduction", null, "mob-target");
    const opened = (from: typeof build) => decodeMcd1Link(encodeMcd1Link(from));
    expect(opened(build)).toEqual({ ...build, id: "shared", updatedAt: expect.any(String) });
    const added = addMcd1Variant(build);
    const changed = updateMcd1Variant(added.build, added.variant.id, (old) => setMcd1Roll(old, 0, "pet-bat"));
    expect(opened(changed).variants?.[0]?.gear.armor?.rolls).toEqual(["pet-bat", null, "mob-target"]);
    expect(rolls(opened(changed))).toEqual(rolls(build));
    // Never change this code: it is what a link looked like before the effects existed.
    expect(encodeMcd1Link(mystery())).toBe("EAAAIsAAAAAAAAAAAFJvbGzH");
    expect(describeMcd1Link(encodeMcd1Link(build))?.description).toBe("Mystery Armor: 35% damage reduction, Mobs target you more");
  });
  it("numbers every roll once and within the link format", () => {
    const ids = MCD1_ROLLS.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(Math.min(...ids)).toBe(1);
    expect(Math.max(...ids)).toBeLessThan(64);
    // The same words as on the armor it is taken from, except the two only Mystery Armor has.
    const known = new Set(mcd1Items.flatMap(({ properties }) => properties.map(({ text }) => text)));
    expect(MCD1_ROLLS.filter(({ text }) => !known.has(text)).map(({ slug }) => slug)).toEqual(["environmental-reduction", "slower"]);
  });
  it("is found by what it can roll", () => {
    expect(mcd1Catalog({ category: "armor", q: "roll to teleport" }).items.map(({ slug }) => slug)).toContain("mystery-armor");
  });
  it("survives saving, and drops effects the catalog does not know", () => {
    const parsed = mcd1BuildSchema.parse(JSON.parse(JSON.stringify(mystery("arrows", "pet-bat"))));
    expect(rolls(parsed)).toEqual(["arrows", "pet-bat", null]);
    parsed.gear.armor!.rolls = ["nope", "pet-bat", "arrows"];
    expect(rolls(cleanMcd1Build(parsed))).toEqual([null, "pet-bat", null]);
  });
});

describe("MCD1 variants", () => {
  const withVariant = () => {
    const { build, variant } = addMcd1Variant(setMcd1ItemPower(melee("hawkbrand"), "melee", 100));
    return { id: variant.id, build: updateMcd1Variant(build, variant.id, (old) => ({ ...equipMcd1Gear(old, "melee", "claymore"), name: "Bosses" })) };
  };
  it("copies the loadout on screen, then keeps edits apart", () => {
    const added = addMcd1Variant(melee("hawkbrand"));
    expect(added.variant).toMatchObject({ name: "", gear: { melee: { item: "hawkbrand" } } });
    const { build, id } = withVariant();
    expect(selectMcd1Variant(build)).toMatchObject({ name: "Тест", gear: { melee: { item: "hawkbrand" } } });
    expect(selectMcd1Variant(build, id)).toMatchObject({ name: "Bosses", gear: { melee: { item: "claymore", power: 100 } } });
    expect(updateMcd1Variant(build, undefined, (old) => ({ ...old, name: "Base" }))).toMatchObject({ name: "Base", variants: [{ name: "Bosses" }] });
    expect(removeMcd1Variant(build, id).variants).toEqual([]);
  });
  it("allows eight, in a link that opens every one", () => {
    let { build } = withVariant();
    while (build.variants!.length < 7) build = addMcd1Variant(build).build;
    expect(() => addMcd1Variant(build)).toThrow("up to 8");
    build = { ...build, name: "ж".repeat(80), variants: build.variants!.map((entry) => ({ ...entry, name: "ж".repeat(80) })) };
    const opened = decodeMcd1Link(encodeMcd1Link(build));
    expect(opened).toMatchObject({ name: build.name, gear: build.gear });
    expect(opened.variants!.map(({ name, gear }) => ({ name, gear }))).toEqual(build.variants!.map(({ name, gear }) => ({ name, gear })));
    expect(new Set(opened.variants!.map(({ id }) => id)).size).toBe(7);
  });
  it("still opens a published code with variants", () => {
    // Never change this code: if it fails, links people already shared are broken.
    expect(decodeMcd1Link("InJMgAAAAAAAAAAAAABFMgAAAAAAAAAAAAAA0KLQtdGB0YIKQm9zc2Vztg")).toMatchObject({ name: "Тест", gear: { melee: { item: "hawkbrand", power: 100 } }, variants: [{ name: "Bosses", gear: { melee: { item: "claymore", power: 100 } } }] });
  });
  it("draws only the variant it is given, without empty slots", () => {
    const { build, id } = withVariant();
    const gear = enchantMcd1Gear(selectMcd1Variant(build, id), "melee", "gilded", { slug: "looting", tier: 2 });
    expect(mcd1ImageSections(gear)).toMatchObject([
      { label: "Weapons", cards: [{ name: "Claymore", power: 100, modifiers: [{ name: "Looting", tier: "II", tone: "special" }] }] },
    ]);
    const full = setMcd1Artifact(equipMcd1Gear(gear, "armor", "wolf-armor"), 1, "harvester");
    expect(mcd1ImageSections(full).map(({ label, half }) => [label, !!half])).toEqual([["Weapons", false], ["Armor", true], ["Artifacts", true]]);
  });
});

describe("MCD1 item power", () => {
  it("stays close to the numbers on the wiki", () => {
    const close = (value: number, wiki: number, share: number) =>
      expect(Math.abs(value / wiki - 1), `${value} against ${wiki}`).toBeLessThan(share);
    const least = (slug: string, power: number) => {
      const scale = mcd1Item(slug)!.power!;
      return scale.kind === "duration"
        ? scale.base + scale.perLevel * power
        : scale.min * mcd1PowerCurve(power);
    };
    // Weakest hit in the tables of Sword, Double Axe, Anchor and Daggers.
    for (const [power, wiki] of [[50, 105], [75, 297], [100, 828], [108, 1147]] as const)
      close(least("sword", power), wiki, 0.02);
    close(least("double-axe", 251), 745_829, 0.02);
    close(least("soul-knife", 251), 1_055_563, 0.03);
    close(least("anchor", 263), 2_930_746, 0.03);
    close(least("daggers", 248), 232_164, 0.03);
    for (const [power, wiki] of [[50, 473], [100, 4088], [121, 9540]] as const)
      close(mcd1ArmorHealth(power), wiki, 0.03);
    // Shown by the game itself: youtube.com/watch?v=xwu7Ofu8QtY
    close(least("skull-scythe", 263), 962_572, 0.01);
    close(least("love-spell-bow", 263), 451_206, 0.01);
    close(mcd1ArmorHealth(263), 3_007_988, 0.01);
    close(least("death-cap-mushroom", 256), 21.4, 0.02);
  });
  it("is optional, kept with the slot and shared in links", () => {
    let build = setMcd1Artifact(melee("sword"), 0, "fireworks-arrow");
    const sword = mcd1Item("sword")!, arrow = mcd1Item("fireworks-arrow")!;
    expect(mcd1ItemPower(build, "melee")).toBeUndefined();
    expect(mcd1PowerText(sword)).toBeUndefined();
    expect(mcd1PropertyText(arrow, "X ranged damage")).toBe("Ranged damage");
    expect(mcd1PropertyText(arrow, "X second stun duration")).toBe("Stun duration");
    expect(mcd1PropertyText(arrow, "X ranged damage", 100)).toMatch(/^≈ 3\.\d+K ranged damage$/);
    // Artifacts stop at 256.
    build = setMcd1ItemPower(setMcd1ItemPower(build, "melee", 263), 0, 263);
    expect([mcd1ItemPower(build, "melee"), mcd1ItemPower(build, 0)]).toEqual([263, 256]);
    expect(mcd1ItemPower(equipMcd1Gear(build, "melee", "axe"), "melee")).toBe(263);
    expect(decodeMcd1Link(encodeMcd1Link(build))).toEqual({ ...build, id: "shared", updatedAt: expect.any(String) });
    build = setMcd1ItemPower(setMcd1ItemPower(build, "melee", null), 0, null);
    expect([mcd1ItemPower(build, "melee"), mcd1ItemPower(build, 0)]).toEqual([undefined, undefined]);
  });
  it("leaves no unexplained X in any text", () => {
    for (const item of mcd1Items) {
      expect(mcd1PowerText(item, 250) ?? "").not.toMatch(/NaN|undefined/);
      for (const { text } of item.properties)
        expect(mcd1PropertyText(item, text, 250), item.name).not.toMatch(/\bX\b|NaN/);
    }
    for (const entry of mcd1Enchantments)
      for (const tier of [1, 2, 3] as const)
        expect(mcd1TierEffect(entry, tier), entry.name).not.toMatch(/\dX\b|\bX\b|%%|% %|undefined/);
    const effect = (slot: "melee" | "ranged" | "armor", slug: string) =>
      mcd1TierEffect(mcd1Enchantment(slot, slug)!, 3);
    expect(effect("melee", "artifact-synergy")).toBe("+80% damage on the next attack after an artifact");
    expect(effect("melee", "exploding")).toBe("Killed mobs explode for 60% of their health");
    expect(effect("melee", "thundering")).toBe("30% chance for lightning: 3× base damage");
    expect(effect("armor", "rush")).toBe("+90% speed for 1 s after taking damage");
    expect(effect("armor", "snowball")).toBe("Stuns a nearby mob every 1 s");
  });
});

describe("MCD1 saved builds", () => {
  const memory = (value?: string) => {
    const data = new Map<string, string>(value === undefined ? [] : [[MCD1_STORAGE_KEY, value]]);
    return { data, getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, text: string) => void data.set(key, text) };
  };
  it("saves, reloads and keeps other tabs' builds", () => {
    const storage = memory();
    const first = createMcd1Store(() => storage);
    first.update(first.read().saved.activeId, (build) => ({ ...build, name: "One" }));
    const second = createMcd1Store(() => storage);
    expect(activeMcd1Build(second.read().saved).name).toBe("One");
    second.add();
    first.update(first.read().saved.builds[0]!.id, (build) => ({ ...build, name: "Uno" }));
    expect(second.read().saved.builds.map((build) => build.name)).toEqual(["Uno", ""]);
  });
  it("reads builds saved by the first prototype and replaces the last deleted one", () => {
    const { id, name, gear, artifacts } = emptyMcd1Build("old", "Old");
    const old = { id, name, gear, artifacts };
    const storage = memory(JSON.stringify({ activeId: "old", builds: [old] }));
    const store = createMcd1Store(() => storage);
    expect(store.read().error).toBeUndefined();
    expect(activeMcd1Build(store.read().saved).name).toBe("Old");
    store.remove("old");
    const { builds, activeId } = store.read().saved;
    expect(builds).toHaveLength(1);
    expect(builds[0]).toMatchObject({ id: activeId, name: "" });
  });
  it("never overwrites saves it cannot read", () => {
    const storage = memory("{broken");
    const store = createMcd1Store(() => storage);
    expect(store.read().error).toContain("unreadable");
    store.add();
    expect(store.read().saved.builds).toHaveLength(2);
    expect(storage.data.get(MCD1_STORAGE_KEY)).toBe("{broken");
  });
  it("saves again, with everything since, once the browser has room", () => {
    const storage = memory();
    let full = true;
    const store = createMcd1Store(() => ({
      ...storage,
      setItem: (key, text) => {
        if (full) throw new Error("full");
        storage.setItem(key, text);
      },
    }));
    const { id } = store.add();
    full = false;
    store.update(id, (build) => ({ ...build, name: "Kept" }));
    expect(store.read().error).toBeUndefined();
    expect(activeMcd1Build(createMcd1Store(() => storage).read().saved).name).toBe("Kept");
  });
  it("says so when the browser refuses to save", () => {
    const store = createMcd1Store(() => ({ getItem: () => null, setItem: () => { throw new Error("full"); } }));
    store.add();
    expect(store.read().error).toContain("did not save");
    expect(store.read().saved.builds).toHaveLength(2);
  });
});

describe("MCD1 catalog", () => {
  it("lists everything once and filters like the builder", () => {
    const all = mcd1Catalog({});
    expect(all.items).toHaveLength(mcd1Items.length);
    expect(new Set(mcd1EnchantmentEntries.map(({ key }) => key)).size).toBe(mcd1EnchantmentEntries.length);
    expect(mcd1EnchantmentEntries.flatMap(({ slots }) => slots)).toHaveLength(mcd1Enchantments.length);
    expect(mcd1CategoryTotals.reduce((sum, { total }) => sum + total, 0)).toBe(all.items.length + all.enchantments.length);
    expect(mcd1Catalog({ q: "claymore", unique: true }).items[0]?.name).toBe("Broadsword");
    expect(mcd1Catalog({ category: "artifact", soul: true }).items.length).toBeGreaterThan(5);
    // The same enchantment with other numbers on bows is an entry of its own.
    expect(mcd1CatalogEntry("anima-conduit-ranged")?.enchantment?.slots).toEqual(["ranged"]);
    expect(mcd1CatalogEntry("nope")).toBeUndefined();
    expect(mcd1Entry("firebrand")?.title).toBe("Firebrand · Minecraft Dungeons 1");
  });
});

describe("MCD1 item pages", () => {
  it("has a page with sources and runes for every item, and one for every enchantment", () => {
    const keys = [...mcd1Items.map(({ slug }) => slug), ...mcd1EnchantmentEntries.map(({ key }) => key)];
    // One address cannot mean two things.
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) expect(mcd1Entry(key)?.description, key).toBeTruthy();
    for (const { slug, slot } of mcd1Items) {
      const details = mcd1ItemDetails(slug)!;
      expect(details.sources.length, slug).toBeGreaterThan(0);
      expect(details.sources.every(({ name }) => name), slug).toBe(true);
      expect(details.runes, slug).toMatch(/^[A-Z]{1,3}$/);
      expect(details.attacks.length > 0, slug).toBe(slot === "melee");
      expect(!!details.effect, slug).toBe(slot === "artifact");
    }
    expect(mcd1Entry("nothing")).toBeUndefined();
  });
  it("knows the lowest difficulty, the DLC and the runes of a source", () => {
    const { sources } = mcd1ItemDetails("exploding-crossbow")!;
    expect(sources.find(({ slug }) => slug === "dingy-jungle")).toMatchObject({ difficulty: "Adventure", dlc: "Jungle Awakens", daily: false });
    expect(sources.find(({ kind }) => kind === "ancient")).toMatchObject({ name: "Ancient Terror", runes: "AOSU" });
    expect(mcd1ItemDetails("wolf-armor")!.sources.find(({ slug }) => slug === "end-wilds")?.daily).toBe(true);
  });
  it("joins equal hits and adds up the combo", () => {
    const rapier = mcd1ItemDetails("rapier")!.attacks;
    expect(rapier.map(({ from, to }) => [from, to])).toEqual([[1, 5], [6, 6], [7, 13], [14, 14]]);
    expect(mcd1ComboTime(rapier)).toBeCloseTo(2.51);
    // The wiki's table for the anchor says 3,699 at power 100, and its combo is a single hit.
    const damage = mcd1ComboDamage(mcd1Item("anchor")!, mcd1ItemDetails("anchor")!.attacks, 100);
    expect(Math.abs(damage / 3699 - 1)).toBeLessThan(0.1);
  });
});
