import { Link } from "@tanstack/react-router";
import { Plus, Sparkles, Square } from "lucide-react";
import type { CatalogItem } from "../catalog/catalog.types";
import { normalizeDetailItem } from "../catalog-details/catalog-detail.loader";
import { itemPath } from "../catalog-details/catalog-detail.model";
import { slotRules } from "../builds/build.compatibility";
import { selectedTier } from "../builds/build.tiers";
import {
  BUILD_SLOTS,
  enchantmentTierAt,
  isGearSlot,
  type Build,
  type BuildSlot,
} from "../builds/build.types";
import { uniqueEffect, withUniqueEffects } from "../builds/build.unique";
import { ItemArtwork } from "../builds/components/ItemArtwork";

export function EquipmentPreview({
  build,
  catalog,
}: {
  build: Build;
  catalog: ReadonlyMap<string, CatalogItem>;
}) {
  return (
    <div className="community-equipment-preview" aria-label="Equipment preview">
      {BUILD_SLOTS.map((slot) => {
        const gear = build.slots[slot];
        const item = gear ? catalog.get(gear.itemSlug) : undefined;
        const label = `${slotRules[slot].label}: ${item?.variation ?? (gear ? "Unavailable item" : "Empty slot")}`;
        return (
          <span
            key={slot}
            className="community-preview-item"
            title={label}
            role="img"
            aria-label={label}
          >
            {gear ? (
              <ItemArtwork item={item} />
            ) : (
              <Plus size={16} aria-hidden="true" />
            )}
          </span>
        );
      })}
    </div>
  );
}
const groups = [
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
] satisfies { label: string; slots: BuildSlot[]; className: string }[];

function CatalogLink({
  item,
  className,
  children,
  label,
  ...props
}: {
  item: CatalogItem;
  className: string;
  label?: string;
} & Omit<React.ComponentProps<"a">, "href">) {
  const path = itemPath(normalizeDetailItem(item)).split("/");
  // An innate effect without a catalog entry still has a readable tooltip.
  if (item.slug.startsWith("unique-effect:"))
    return (
      <span className={className} aria-label={label} tabIndex={0} title={label}>
        {children}
      </span>
    );
  return (
    <Link
      {...props}
      role="link"
      to="/catalog/$category/$slug"
      params={{ category: path[2], slug: path[3] }}
      search={{ returnTo: undefined, power: undefined }}
      className={className}
      aria-label={label}
    >
      {children}
    </Link>
  );
}

export function CommunityEquipment({
  build,
  catalog,
}: {
  build: Build;
  catalog: ReadonlyMap<string, CatalogItem>;
}) {
  const resolved = withUniqueEffects(build, catalog);
  return (
    <div className="community-board build-board" aria-label="Build equipment">
      <div className="community-modifier-legend">
        <span>
          <Sparkles size={12} /> Enchantment
        </span>
        <span>
          <Square size={11} /> Effects
        </span>
        <span className="community-unique-legend">U · Unique effect</span>
      </div>
      {groups.map((group) => (
        <section key={group.label}>
          <h2 className="board-section-title">{group.label}</h2>
          <div className={group.className}>
            {group.slots.map((slot) => {
              const gear = resolved.slots[slot];
              const item = gear ? catalog.get(gear.itemSlug) : undefined;
              const fixed = uniqueEffect(item);
              const enchantments =
                gear && isGearSlot(slot)
                  ? gear.enchantments.flatMap((slug, index) => {
                      const enchantment = slug ? catalog.get(slug) : undefined;
                      return enchantment
                        ? [
                            {
                              item: enchantment,
                              tier: selectedTier(
                                enchantment,
                                enchantmentTierAt(gear, index),
                                item?.category,
                              )?.tier,
                              kind: "enchantment",
                              unique: false,
                            },
                          ]
                        : [];
                    })
                  : [];
              const modifiers = gear
                ? [
                    ...enchantments,
                    ...gear.effects.flatMap((slug, index) => {
                      const modifier = slug ? catalog.get(slug) : undefined;
                      const unique = index === 0 && !!fixed;
                      return modifier
                        ? [
                            {
                              item: modifier,
                              tier: unique
                                ? "unique"
                                : selectedTier(
                                    modifier,
                                    gear.effectTiers?.[index],
                                    item?.category,
                                  )?.tier,
                              kind: "effect",
                              unique,
                            },
                          ]
                        : [];
                    }),
                  ]
                : [];
              const tier =
                item?.category === "talisman"
                  ? selectedTier(item, gear?.itemTier, item.category)?.tier
                  : undefined;
              const content = (
                <>
                  <span className="gear-art">
                    <ItemArtwork item={item} />
                  </span>
                  <span className="gear-copy">
                    <span className="eyebrow">{slotRules[slot].label}</span>
                    <span className="gear-name">
                      {item?.variation ??
                        (gear ? "Unavailable item" : "Empty slot")}
                      {tier ? ` ${tier}` : ""}
                    </span>
                  </span>
                </>
              );
              return (
                <article className="community-gear gear-slot" key={slot}>
                  {item ? (
                    <CatalogLink item={item} className="gear-select">
                      {content}
                    </CatalogLink>
                  ) : (
                    <div className="gear-select community-empty-gear">
                      {content}
                    </div>
                  )}
                  {modifiers.length > 0 && (
                    <div className="gear-modifiers">
                      {modifiers.map((modifier, index) => {
                        const label = `${modifier.kind === "enchantment" ? "Enchantment" : modifier.unique ? "Unique effect" : "Effect"}: ${modifier.item.variation}${modifier.tier && modifier.tier !== "unique" ? ` · Tier ${modifier.tier}` : ""}`;
                        if (modifier.item.slug.startsWith("unique-effect:"))
                          return (
                            <span
                              key={`${modifier.kind}-${index}`}
                              className="modifier-button effect unique-effect"
                              title={label}
                              aria-label={label}
                              tabIndex={0}
                            >
                              <span className="modifier-art">
                                <ItemArtwork item={modifier.item} />
                              </span>
                              <span
                                className="modifier-tier"
                                aria-hidden="true"
                              >
                                U
                              </span>
                            </span>
                          );
                        return (
                          <CatalogLink
                            key={`${modifier.kind}-${index}`}
                            item={modifier.item}
                            label={label}
                            title={label}
                            className={`modifier-button ${modifier.kind} ${modifier.unique ? "unique-effect" : ""}`}
                          >
                            <span className="modifier-art">
                              <ItemArtwork item={modifier.item} />
                            </span>
                            {modifier.tier && (
                              <span
                                className="modifier-tier"
                                aria-hidden="true"
                              >
                                {modifier.tier === "unique"
                                  ? "U"
                                  : modifier.tier}
                              </span>
                            )}
                          </CatalogLink>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
