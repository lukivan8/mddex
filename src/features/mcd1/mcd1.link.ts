import {
  cleanMcd1Build,
  emptyMcd1Build,
  MCD1_ARTIFACT_COUNT,
  MCD1_ENCHANTMENT_COUNT,
  MCD1_GEAR_SLOTS,
  MCD1_ROLL_COUNT,
  mcd1Enchantment,
  mcd1Enchantments,
  mcd1HasRolls,
  mcd1Item,
  mcd1Items,
  type Mcd1Build,
  type Mcd1Pick,
  type Mcd1Tier,
} from "./mcd1.build";
import { MAX_BUILD_VARIANTS } from "../builds/build.types";
import { MCD1_ROLLS, mcd1Roll } from "./mcd1.mystery";
import { MCD1_MAX_POWER } from "./mcd1.power";

/**
 * The whole build in about 40 characters, so a link needs no server and never
 * expires: permanent catalog numbers packed into bits, then the name.
 * Changing the layout needs a new version; old links must keep opening.
 * Version 1 is one loadout. Version 2 adds the number of variants after it, then
 * every loadout in turn, and ends with one line of name for each.
 * Version 3 is version 2, also for a single loadout, with the three rolls of
 * Mystery Armor after its enchantments. It is used only when there are any.
 */
const VERSION = 1;
const VARIANTS_VERSION = 2;
const ROLLS_VERSION = 3;
const ROLL_BITS = 6;
const VARIANT_COUNT_BITS = 3;
const ITEM_BITS = 10;
const ENCHANTMENT_BITS = 8;
const POWER_BITS = 9;
/** Eight full loadouts with the longest names still fit. */
const MAX_LENGTH = 4096;
const itemsById = new Map(mcd1Items.map((item) => [item.id, item.slug]));
const rollsById = new Map(MCD1_ROLLS.map((roll) => [roll.id, roll.slug]));
const enchantmentsById = new Map(mcd1Enchantments.map((entry) => [entry.id, entry.slug]));

/** Catches links that lost characters on the way. */
const checksum = (bytes: Uint8Array) =>
  bytes.reduce((sum, byte) => (sum * 31 + byte) % 251, 7);

export function encodeMcd1Link(build: Mcd1Build): string {
  let bits = "";
  const write = (value: number, size: number) => {
    bits += value.toString(2).padStart(size, "0");
  };
  const writeItem = (slug?: string | null, power?: number | null) => {
    const id = mcd1Item(slug)?.id ?? 0;
    write(id, ITEM_BITS);
    if (!id) return false;
    write(power ? 1 : 0, 1);
    if (power) write(power, POWER_BITS);
    return true;
  };
  const variants = build.variants ?? [];
  const rolled = [build, ...variants].some(({ gear }) => gear.armor?.rolls?.some(Boolean));
  write(rolled ? ROLLS_VERSION : variants.length ? VARIANTS_VERSION : VERSION, 4);
  if (rolled || variants.length) write(variants.length, VARIANT_COUNT_BITS);
  for (const { gear: worn, artifacts, artifactPower } of [build, ...variants]) {
    for (const slot of MCD1_GEAR_SLOTS) {
      const gear = worn[slot];
      if (!writeItem(gear?.item, gear?.power) || !gear) continue;
      for (const pick of [...gear.enchantments, gear.gilded]) {
        const id = mcd1Enchantment(slot, pick?.slug)?.id ?? 0;
        write(id, ENCHANTMENT_BITS);
        if (id && pick) write(pick.tier, 2);
      }
      if (rolled && mcd1HasRolls(mcd1Item(gear.item)))
        for (let index = 0; index < MCD1_ROLL_COUNT; index++)
          write(mcd1Roll(gear.rolls?.[index])?.id ?? 0, ROLL_BITS);
    }
    artifacts.forEach((slug, index) => writeItem(slug, artifactPower[index]));
  }
  const names = variants.length
    ? [build, ...variants].map(({ name }) => name.replace(/\s+/g, " ").trim()).join("\n")
    : build.name.trim();
  bits = bits.padEnd(Math.ceil(bits.length / 8) * 8, "0");
  const body = new Uint8Array([
    ...bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)),
    ...new TextEncoder().encode(names),
  ]);
  return btoa(String.fromCharCode(...body, checksum(body)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

export function decodeMcd1Link(code: string): Mcd1Build {
  try {
    if (!code || code.length > MAX_LENGTH) throw new Error();
    const all = Uint8Array.from(
      atob(code.replaceAll("-", "+").replaceAll("_", "/")),
      (char) => char.charCodeAt(0),
    );
    const body = all.subarray(0, -1);
    if (checksum(body) !== all.at(-1)) throw new Error();
    const bits = Array.from(body, (byte) => byte.toString(2).padStart(8, "0")).join("");
    let at = 0;
    const read = (size: number) => {
      if (at + size > bits.length) throw new Error();
      return parseInt(bits.slice(at, (at += size)), 2);
    };
    const readItem = () => {
      const id = read(ITEM_BITS);
      if (!id) return undefined;
      const power = read(1) ? read(POWER_BITS) : undefined;
      if (power !== undefined && (power < 1 || power > MCD1_MAX_POWER)) throw new Error();
      return { item: itemsById.get(id) ?? "", power };
    };
    const readPick = (): Mcd1Pick | null => {
      const id = read(ENCHANTMENT_BITS);
      if (!id) return null;
      const tier = read(2);
      if (!tier) throw new Error();
      const slug = enchantmentsById.get(id);
      return slug ? { slug, tier: tier as Mcd1Tier } : null;
    };
    const version = read(4);
    if (![VERSION, VARIANTS_VERSION, ROLLS_VERSION].includes(version)) throw new Error();
    const readLoadout = (): Mcd1Build => {
      const build = emptyMcd1Build("shared");
      for (const slot of MCD1_GEAR_SLOTS) {
        const found = readItem();
        if (!found) continue;
        build.gear[slot] = {
          item: found.item,
          ...(found.power ? { power: found.power } : {}),
          enchantments: Array.from({ length: MCD1_ENCHANTMENT_COUNT }, readPick),
          gilded: readPick(),
        };
        if (version === ROLLS_VERSION && mcd1HasRolls(mcd1Item(found.item)))
          build.gear[slot].rolls = Array.from(
            { length: MCD1_ROLL_COUNT },
            () => rollsById.get(read(ROLL_BITS)) ?? null,
          );
      }
      for (let index = 0; index < MCD1_ARTIFACT_COUNT; index++) {
        const found = readItem();
        build.artifacts[index] = found?.item ?? null;
        build.artifactPower[index] = found?.power ?? null;
      }
      return build;
    };
    const count = version !== VERSION ? read(VARIANT_COUNT_BITS) : 0;
    if (count >= MAX_BUILD_VARIANTS) throw new Error();
    const [build, ...variants] = Array.from({ length: count + 1 }, readLoadout);
    if (!build) throw new Error();
    const text = new TextDecoder("utf-8", { fatal: true }).decode(
      body.subarray(Math.ceil(at / 8)),
    );
    const names = count ? text.split("\n") : [text];
    if (names.length !== count + 1) throw new Error();
    build.name = names[0]!.slice(0, 80);
    if (count)
      build.variants = variants.map(({ gear, artifacts, artifactPower }, index) => ({
        id: `variant-${index + 2}`,
        name: names[index + 1]!.slice(0, 80),
        gear,
        artifacts,
        artifactPower,
      }));
    return cleanMcd1Build(build);
  } catch {
    throw new Error("This build link is not valid.");
  }
}

/** Title and text that chats show under a shared link. */
export function describeMcd1Link(code: string) {
  try {
    const build = decodeMcd1Link(code);
    const gear = MCD1_GEAR_SLOTS.flatMap((slot) => {
      const worn = build.gear[slot];
      const item = mcd1Item(worn?.item);
      if (!worn || !item) return [];
      const names = [
        ...(worn.rolls ?? []).flatMap((slug) => mcd1Roll(slug)?.text ?? []),
        ...[...worn.enchantments, worn.gilded].flatMap(
          (pick) => mcd1Enchantment(slot, pick?.slug)?.name ?? [],
        ),
      ];
      return [names.length ? `${item.name}: ${names.join(", ")}` : item.name];
    });
    const artifacts = build.artifacts.flatMap((slug) => mcd1Item(slug)?.name ?? []);
    return {
      title: `${build.name || "Shared build"} · Minecraft Dungeons 1`,
      description: [...gear, artifacts.join(", ")].filter(Boolean).join(" | "),
    };
  } catch {
    return undefined;
  }
}
