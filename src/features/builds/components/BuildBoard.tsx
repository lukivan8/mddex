import { Button, Skeleton, Tooltip } from "@heroui/react";
import { Plus, X, Sparkles } from "lucide-react";
import type { CatalogItem } from "../../catalog/catalog.types";
import { selectionTargets } from "../build.selection";
import { slotRules } from "../build.compatibility";
import { uniqueEffect } from "../build.unique";
import { selectedTier } from "../build.tiers";
import type { ModifierTier } from "../build.types";
import {
  ENCHANTMENT_COUNT,
  EFFECT_COUNT,
  enchantmentTierAt,
  supportsEffects,
  supportsItemPower,
  isGearSlot,
  type Build,
  type BuildSlot,
  type BuildTarget,
} from "../build.types";
import { ItemArtwork } from "./ItemArtwork";
function GearSlotCard({
  slot,
  build,
  catalog,
  target,
  onTarget,
  onClear,
  readOnly,
  catalogPending,
  showGilded = false,
  showRefined = false,
}: BoardProps & { slot: BuildSlot }) {
  const equipped = build.slots[slot];
  const item = equipped ? catalog.get(equipped.itemSlug) : undefined;
  const fixed = uniqueEffect(item);
  const visibleEnchantments =
    showGilded || !!equipped?.enchantments[1] ? ENCHANTMENT_COUNT : 1;
  const visibleEffects =
    showRefined || !!equipped?.effects[3] ? EFFECT_COUNT : 3;
  const tierFor = (slug?: string | null, tier?: ModifierTier | null) => {
    const modifier = slug ? catalog.get(slug) : undefined;
    return modifier ? selectedTier(modifier, tier)?.tier : undefined;
  };
  const name =
    item?.variation ?? (equipped ? "Unavailable item" : "Choose item");
  const talismanTier =
    item?.category === "talisman"
      ? selectedTier(item, equipped?.itemTier, item.category)?.tier
      : undefined;
  const active =
    target?.kind === "item" &&
    selectionTargets(target).some((position) => position.slot === slot);
  return (
    <div
      className={`gear-slot ${equipped ? "equipped" : ""} ${active ? "active" : ""}`}
    >
      <button
        type="button"
        disabled={readOnly}
        className="gear-select"
        aria-label={`Choose ${slotRules[slot].label}`}
        aria-pressed={active}
        onClick={() => onTarget({ kind: "item", slot })}
      >
        <span className="gear-art">
          {equipped ? (
            catalogPending ? (
              <Skeleton className="build-loading-art" />
            ) : (
              <ItemArtwork item={item} />
            )
          ) : (
            <Plus size={22} />
          )}
          {equipped &&
            !catalogPending &&
            supportsItemPower(slot) &&
            (equipped.power ?? 1) > 1 && (
              <span
                className="gear-power"
                aria-label={`Power ${equipped.power ?? 1}`}
              >
                {equipped.power ?? 1}
              </span>
            )}
        </span>
        <span className="gear-copy">
          <span className="eyebrow">{slotRules[slot].label}</span>
          <span className="gear-name">
            {equipped && catalogPending ? (
              <Skeleton className="build-loading-item-name" />
            ) : (
              name
            )}
            {talismanTier ? ` ${talismanTier}` : ""}
          </span>
        </span>
      </button>
      {equipped && !readOnly && (
        <Button
          isIconOnly
          size="sm"
          variant="ghost"
          className="gear-clear"
          aria-label={`Clear ${slotRules[slot].label}`}
          onPress={() => onClear({ kind: "item", slot })}
        >
          <X size={13} />
        </Button>
      )}
      {(isGearSlot(slot) || supportsEffects(slot)) && (
        <div
          className={`gear-modifiers ${isGearSlot(slot) ? "with-enchantment" : ""}`}
        >
          {isGearSlot(slot) && (
            <div className="gear-modifier-group gear-enchantments">
              {Array.from({ length: visibleEnchantments }, (_, index) => (
                <ModifierButton
                  key={`enchantment-${index}`}
                  slot={slot}
                  kind="enchantment"
                  index={index}
                  equipped={!!equipped}
                  slug={equipped?.enchantments[index]}
                  tier={tierFor(
                    equipped?.enchantments[index],
                    enchantmentTierAt(equipped, index),
                  )}
                  gilded={index === 1}
                  catalog={catalog}
                  target={target}
                  readOnly={readOnly}
                  catalogPending={catalogPending}
                  onTarget={onTarget}
                />
              ))}
            </div>
          )}
          {supportsEffects(slot) && (
            <div className="gear-modifier-group gear-effects">
              {Array.from({ length: visibleEffects }, (_, index) => (
                <ModifierButton
                  key={index}
                  slot={slot}
                  kind="effect"
                  index={index}
                  equipped={!!equipped}
                  slug={equipped?.effects[index]}
                  catalog={catalog}
                  target={target}
                  readOnly={readOnly}
                  catalogPending={catalogPending}
                  locked={index === 0 && !!fixed}
                  refined={index === 3}
                  tier={
                    index === 0 && fixed
                      ? typeof fixed.game_data?.fixed_tier === "string"
                        ? fixed.game_data.fixed_tier
                        : "unique"
                      : tierFor(
                          equipped?.effects[index],
                          equipped?.effectTiers?.[index],
                        )
                  }
                  onTarget={onTarget}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
function ModifierButton({
  slot,
  kind,
  index,
  equipped,
  slug,
  catalog,
  target,
  onTarget,
  readOnly,
  catalogPending,
  locked = false,
  gilded = false,
  refined = false,
  tier,
}: Pick<
  BoardProps,
  "catalog" | "target" | "onTarget" | "readOnly" | "catalogPending"
> & {
  slot: BuildSlot;
  kind: "enchantment" | "effect";
  index: number;
  equipped: boolean;
  slug?: string | null;
  locked?: boolean;
  gilded?: boolean;
  refined?: boolean;
  tier?: string;
}) {
  const item = slug ? catalog.get(slug) : undefined;
  const label =
    item?.variation ??
    (slug
      ? `Unavailable ${kind}`
      : gilded
        ? "Empty gilded enchantment"
        : refined
          ? "Empty refined effect"
          : `Empty ${kind}`);
  const selected =
    target?.kind === kind &&
    target.slot === slot &&
    (kind === "effect" || target.index === index);
  const choose = () => {
    if (!equipped) onTarget({ kind: "item", slot });
    else if (kind === "enchantment" && isGearSlot(slot))
      onTarget({ kind, slot, index });
    else onTarget({ kind: "effect", slot, index });
  };
  return (
    <Tooltip delay={150}>
      <Tooltip.Trigger<"button">
        render={(props) => (
          <button
            {...props}
            type="button"
            disabled={readOnly}
            className={`modifier-button ${kind} ${selected ? "active" : ""} ${locked ? "unique-effect" : ""} ${gilded ? "gilded-slot" : ""} ${refined ? "refined-slot" : ""}`}
            aria-label={`${slotRules[slot].label} ${gilded ? "gilded " : refined ? "refined " : ""}${kind} ${index + 1}: ${label}${locked ? " (unique effect, locked)" : ""}`}
            aria-pressed={selected}
            onClick={choose}
          >
            <span className="modifier-art">
              {slug ? (
                catalogPending ? (
                  <Skeleton className="build-loading-modifier" />
                ) : (
                  <ItemArtwork item={item} />
                )
              ) : kind === "enchantment" ? (
                <Sparkles size={15} />
              ) : (
                <Plus size={14} />
              )}
            </span>
            {tier && (
              <span className="modifier-tier" aria-hidden="true">
                {tier === "unique" ? "U" : tier}
              </span>
            )}
          </button>
        )}
      />
      <Tooltip.Content>
        {equipped
          ? `${label}${tier && tier !== "unique" ? ` · Tier ${tier}` : ""}${locked ? " · Unique effect (locked)" : ""}`
          : "Choose equipment first"}
      </Tooltip.Content>
    </Tooltip>
  );
}
type BoardProps = {
  readOnly?: boolean;
  catalogPending?: boolean;
  showGilded?: boolean;
  showRefined?: boolean;
  build: Build;
  catalog: ReadonlyMap<string, CatalogItem>;
  target?: BuildTarget;
  onTarget: (target: BuildTarget) => void;
  onClear: (target: BuildTarget) => void;
};
const sections: { label: string; slots: BuildSlot[]; className: string }[] = [
  { label: "Weapons", slots: ["melee", "ranged"], className: "weapon-slots" },
  {
    label: "Armor",
    slots: ["head", "torso", "legs", "feet"],
    className: "armor-slots",
  },
  {
    label: "Artifacts",
    slots: ["artifact1", "artifact2", "artifact3"],
    className: "trinket-slots artifact-slots",
  },
  {
    label: "Talismans",
    slots: ["talisman1", "talisman2", "talisman3"],
    className: "trinket-slots",
  },
];
export function BuildBoard(props: BoardProps) {
  return (
    <div className="build-board" aria-label="Loadout equipment">
      {sections.map((section) => (
        <section key={section.label}>
          <h2 className="board-section-title">{section.label}</h2>
          <div className={section.className}>
            {section.slots.map((slot) => (
              <GearSlotCard key={slot} slot={slot} {...props} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
