import { randomId } from "../../lib/random-id";
import { MAX_BUILD_VARIANTS } from "../builds/build.types";
import type { Mcd1Build } from "./mcd1.schema";

/** The same rules as builds/build.variants.ts, for Dungeons 1 equipment. */
const equipmentOf = ({ gear, artifacts, artifactPower }: Mcd1Build) => ({
  gear,
  artifacts,
  artifactPower,
});

export function selectMcd1Variant(build: Mcd1Build, id?: string): Mcd1Build {
  const variant = build.variants?.find((entry) => entry.id === id);
  return variant
    ? { ...build, ...equipmentOf({ ...build, ...variant }), name: variant.name }
    : build;
}

/** Keeps the base loadout intact when a variant is edited. */
export function updateMcd1Variant(
  build: Mcd1Build,
  id: string | undefined,
  edit: (selected: Mcd1Build) => Mcd1Build,
): Mcd1Build {
  const next = edit(selectMcd1Variant(build, id));
  if (!build.variants?.some((entry) => entry.id === id)) return next;
  return {
    ...build,
    variants: build.variants.map((entry) =>
      entry.id === id
        ? { id: entry.id, name: next.name, ...equipmentOf(next) }
        : entry,
    ),
  };
}

/** Copies the equipment on screen; the new variant gets its own name. */
export function addMcd1Variant(build: Mcd1Build, sourceId?: string) {
  if ((build.variants?.length ?? 0) >= MAX_BUILD_VARIANTS - 1)
    throw new Error(`A build can have up to ${MAX_BUILD_VARIANTS} variants.`);
  const variant = {
    id: randomId(),
    name: "",
    ...structuredClone(equipmentOf(selectMcd1Variant(build, sourceId))),
  };
  return {
    build: { ...build, variants: [...(build.variants ?? []), variant] },
    variant,
  };
}

export const removeMcd1Variant = (build: Mcd1Build, id: string): Mcd1Build => ({
  ...build,
  variants: build.variants?.filter((entry) => entry.id !== id),
});
