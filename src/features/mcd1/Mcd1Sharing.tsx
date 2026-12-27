import { trackEvent } from "../analytics/analytics.browser";
import type { ImageCard, ImageSection } from "../builds/build.image";
import {
  buildImageFile,
  ShareButton,
  type ShareLink,
} from "../builds/components/ShareDialog";
import {
  MCD1_GEAR_SLOTS,
  mcd1Enchantment,
  mcd1Item,
  mcd1ItemPower,
  mcd1Numeral,
  type Mcd1Build,
  type Mcd1GearSlot,
} from "./mcd1.build";
import { builtInMcd1, MCD1_SLOT_LABELS } from "./mcd1.catalog";
import { mcd1Roll, mcd1RollTone } from "./mcd1.mystery";
import { encodeMcd1Link } from "./mcd1.link";

/** What the image shows, laid out like the Dungeons 2 one. */
export function mcd1ImageSections(build: Mcd1Build): ImageSection[] {
  const gearCard = (slot: Mcd1GearSlot): ImageCard[] => {
    const gear = build.gear[slot];
    const item = mcd1Item(gear?.item);
    if (!gear || !item) return [];
    const picks = [...gear.enchantments, gear.gilded].flatMap((pick, index) => {
      const found = mcd1Enchantment(slot, pick?.slug);
      if (!pick || !found) return [];
      const tone = index === gear.enchantments.length ? "special" : "enchantment";
      return [
        { name: found.name, tier: mcd1Numeral(pick.tier), image: found.image, tone } as const,
      ];
    });
    const builtIn = builtInMcd1(item).map(
      ({ name, image, exclusive, tier }) =>
        ({ name, tier: exclusive ? undefined : mcd1Numeral(tier), image, tone: "special" }) as const,
    );
    return [
      {
        label: MCD1_SLOT_LABELS[slot],
        name: item.name,
        power: mcd1ItemPower(build, slot),
        image: item.image,
        modifiers: [
          ...(gear.rolls ?? []).flatMap((slug) => {
            const roll = mcd1Roll(slug);
            return roll ? [{ name: roll.text, tone: mcd1RollTone(roll) } as const] : [];
          }),
          ...picks,
          ...builtIn,
        ],
      },
    ];
  };
  const [melee, ranged, armor] = MCD1_GEAR_SLOTS;
  // Side by side the image is a square; alone each gets the full width.
  const beside = !!build.gear[armor] && build.artifacts.some(Boolean);
  return [
    {
      label: "Weapons",
      columns: 2,
      cards: [...gearCard(melee), ...gearCard(ranged)],
    },
    {
      label: "Armor",
      columns: beside ? 1 : 2,
      half: beside,
      cards: gearCard(armor),
    },
    {
      label: "Artifacts",
      columns: beside ? 1 : 3,
      half: beside,
      cards: build.artifacts.flatMap((slug, index): ImageCard[] => {
        const item = mcd1Item(slug);
        return item
          ? [
              {
                label: `Artifact ${index + 1}`,
                name: item.name,
                power: mcd1ItemPower(build, index),
                image: item.image,
                modifiers: [],
              },
            ]
          : [];
      }),
    },
  ].filter((section) => section.cards.length > 0);
}

/** Longer addresses do not fit on the bottom line of the image. */
const MAX_LABEL = 64;
function createLink(build: Mcd1Build): ShareLink {
  const href = `${window.location.origin}/mcd1/build?b=${encodeMcd1Link(build)}`;
  const label = href.replace(/^https?:\/\//, "");
  return { href, label: label.length > MAX_LABEL ? "mddex.net" : label };
}

export function Mcd1ShareButton({
  root,
  build,
  variantIndex,
  compact,
}: {
  /** The whole build; the link opens it with every variant. */
  root: Mcd1Build;
  /** The variant on screen; the image shows only this one. */
  build: Mcd1Build;
  variantIndex?: number;
  compact?: boolean;
}) {
  return (
    <ShareButton
      compact={compact}
      createLink={async () => createLink(root)}
      createImage={(link) =>
        buildImageFile({
          game: 1,
          name: root.name,
          variant:
            variantIndex === undefined
              ? undefined
              : { index: variantIndex, name: build.name },
          sections: mcd1ImageSections(build),
          link,
        })
      }
      onShared={() => trackEvent("build_shared")}
    />
  );
}
