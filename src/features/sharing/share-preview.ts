import type { CatalogItem } from "../catalog/catalog.types";
import { BUILD_SLOTS, type Build, type BuildSlot } from "../builds/build.types";

export type SharePreview = {
  title: string;
  description: string;
  image?: string;
};

/** The gist of a build for a link preview: name, weapons, artifacts, one icon. */
export function sharePreview(
  build: Build,
  catalog: ReadonlyMap<string, CatalogItem>,
): SharePreview | undefined {
  const item = (slot: BuildSlot) =>
    catalog.get(build.slots[slot]?.itemSlug ?? "");
  const names = (slots: BuildSlot[]) =>
    slots.flatMap((slot) => item(slot)?.variation ?? []).join(" + ");
  const lines = [
    names(["melee", "ranged"]),
    names(["artifact1", "artifact2", "artifact3"]),
  ].filter(Boolean);
  if (!lines.length) lines.push(names(["head", "torso", "legs", "feet"]));
  if (!lines[0]) return undefined;
  return {
    title: build.name.trim() || "Minecraft Dungeons 2 build",
    description: lines.join(" · "),
    image:
      BUILD_SLOTS.map((slot) => item(slot)?.image).find(Boolean) ?? undefined,
  };
}
