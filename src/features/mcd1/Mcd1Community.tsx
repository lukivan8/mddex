import { Link } from "@tanstack/react-router";
import { Plus, Sparkles, Square } from "lucide-react";
import type { ReactNode } from "react";
import {
  COMMUNITY_PAGES,
  type CommunityGame,
} from "../community/community.game";
import { communitySchemas } from "../community/community.schema";
import { Art, Properties } from "./Mcd1Parts";
import { Summary } from "./Mcd1Summary";
import {
  cleanMcd1Build,
  emptyMcd1Build,
  mcd1Enchantment,
  mcd1FilledSlots,
  mcd1Item,
  mcd1ItemPower,
  mcd1Numeral,
  mcd1WornItem,
  type Mcd1Build,
  type Mcd1Enchantment,
  type Mcd1GearSlot,
  type Mcd1Place,
} from "./mcd1.build";
import {
  builtInMcd1,
  MCD1_SLOT_LABELS,
  mcd1EnchantmentEntries,
} from "./mcd1.catalog";
import { getMcd1Store, useMcd1Saved } from "./mcd1.saved";
import { selectMcd1Variant } from "./mcd1.variants";
import "./mcd1.css";

/** The same places in the same order as on the builder's board. */
const places = (build: Mcd1Build) => [
  ...(["melee", "ranged", "armor"] as const).map((slot) => ({
    place: slot as Mcd1Place,
    label: MCD1_SLOT_LABELS[slot],
    slug: build.gear[slot]?.item,
  })),
  ...build.artifacts.map((slug, index) => ({
    place: index as Mcd1Place,
    label: `Artifact ${index + 1}`,
    slug,
  })),
];
const itemName = (slug?: string | null) =>
  mcd1Item(slug)?.name ?? (slug ? "Unavailable item" : "Empty slot");

function Preview({ build }: { build: Mcd1Build }) {
  return (
    <div className="community-equipment-preview" aria-label="Equipment preview">
      {places(build).map(({ place, label, slug }) => {
        const title = `${label}: ${itemName(slug)}`;
        return (
          <span
            key={place}
            className="community-preview-item"
            title={title}
            role="img"
            aria-label={title}
          >
            {slug ? (
              <Art item={mcd1Item(slug)} />
            ) : (
              <Plus size={16} aria-hidden="true" />
            )}
          </span>
        );
      })}
    </div>
  );
}

function CatalogLink({
  slug,
  className,
  title,
  children,
}: {
  slug: string;
  className: string;
  title?: string;
  children: ReactNode;
}) {
  return (
    <Link
      to="/mcd1/catalog/$slug"
      params={{ slug }}
      className={className}
      title={title}
      aria-label={title}
    >
      {children}
    </Link>
  );
}

function Modifier({
  slot,
  entry,
  tier,
  kind,
}: {
  slot: Mcd1GearSlot;
  entry: Mcd1Enchantment;
  tier?: string;
  kind: "Enchantment" | "Gilded enchantment" | "Built in";
}) {
  const page = mcd1EnchantmentEntries.find(
    ({ entry: { slug }, slots }) => slug === entry.slug && slots.includes(slot),
  );
  return (
    <CatalogLink
      slug={page?.key ?? entry.slug}
      title={`${kind}: ${entry.name}${tier ? ` · Tier ${tier}` : ""}`}
      className={`modifier-button ${
        {
          Enchantment: "enchantment",
          "Gilded enchantment": "enchantment gilded-slot",
          "Built in": "effect unique-effect",
        }[kind]
      }`}
    >
      <span className="modifier-art">
        <Art item={entry} />
      </span>
      {tier && (
        <span className="modifier-tier" aria-hidden="true">
          {tier}
        </span>
      )}
    </CatalogLink>
  );
}

function Modifiers({ build, slot }: { build: Mcd1Build; slot: Mcd1GearSlot }) {
  const gear = build.gear[slot];
  const item = mcd1Item(gear?.item);
  if (!gear || !item) return null;
  const picks = [...gear.enchantments, gear.gilded].flatMap((pick, index) => {
    const entry = mcd1Enchantment(slot, pick?.slug);
    return pick && entry
      ? [
          <Modifier
            key={index}
            slot={slot}
            entry={entry}
            tier={mcd1Numeral(pick.tier)}
            kind={
              index === gear.enchantments.length
                ? "Gilded enchantment"
                : "Enchantment"
            }
          />,
        ]
      : [];
  });
  const builtIn = builtInMcd1(item);
  if (!picks.length && !builtIn.length && !gear.rolls) return null;
  return (
    <div className="gear-modifiers">
      {gear.rolls && <Properties item={mcd1WornItem(gear)!} className="mcd1-rolled" />}
      {picks}
      {builtIn.map((entry) => (
        <Modifier
          key={entry.slug}
          slot={slot}
          entry={entry}
          tier={entry.exclusive ? undefined : mcd1Numeral(entry.tier)}
          kind="Built in"
        />
      ))}
    </div>
  );
}

function Equipment({ build }: { build: Mcd1Build }) {
  const all = places(build);
  const groups = [
    { label: "Weapons", cards: all.slice(0, 2), className: "weapon-slots" },
    { label: "Armor", cards: all.slice(2, 3), className: "" },
    {
      label: "Artifacts",
      cards: all.slice(3),
      className: "trinket-slots artifact-slots",
    },
  ];
  return (
    <div
      className="community-board build-board mcd1-board"
      aria-label="Build equipment"
    >
      <div className="community-modifier-legend">
        <span>
          <Sparkles size={12} /> Enchantment
        </span>
        <span className="community-unique-legend">
          <Sparkles size={12} /> Gilded
        </span>
        <span className="community-unique-legend">
          <Square size={11} /> Built in
        </span>
      </div>
      {groups.map((group) => (
        <section key={group.label}>
          <h2 className="board-section-title">{group.label}</h2>
          <div className={group.className}>
            {group.cards.map(({ place, label, slug }) => {
              const item = mcd1Item(slug);
              const power = mcd1ItemPower(build, place);
              const content = (
                <>
                  <span className="gear-art">
                    {slug ? <Art item={item} /> : null}
                    {item && power && (
                      <span className="gear-power" aria-label={`Power ${power}`}>
                        {power}
                      </span>
                    )}
                  </span>
                  <span className="gear-copy">
                    <span className="eyebrow">{label}</span>
                    <span className="gear-name">{itemName(slug)}</span>
                  </span>
                </>
              );
              return (
                <article className="community-gear gear-slot" key={place}>
                  {item ? (
                    <CatalogLink slug={item.slug} className="gear-select">
                      {content}
                    </CatalogLink>
                  ) : (
                    <div className="gear-select community-empty-gear">
                      {content}
                    </div>
                  )}
                  {typeof place === "string" && (
                    <Modifiers build={build} slot={place} />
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

const LocalBuilds: CommunityGame<Mcd1Build, undefined>["LocalBuilds"] = ({
  fallback,
  children,
}) => {
  const snapshot = useMcd1Saved();
  if (!snapshot) return fallback("");
  // The builder always has a build open; one that was never touched is not worth listing.
  const list = snapshot.saved.builds
    .filter((build) => build.name || mcd1FilledSlots(build))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const get = (id: string) => list.find((build) => build.id === id);
  return children({
    list,
    activeId: (get(snapshot.saved.activeId) ?? list[0])?.id,
    get,
    create: async (name) => getMcd1Store().add(emptyMcd1Build("", name)),
  });
};

export const MCD1_COMMUNITY: CommunityGame<Mcd1Build, undefined> = {
  pages: COMMUNITY_PAGES[1],
  query: "?game=1",
  draftKey: "mddex.mcd1.community-draft.v1",
  publishKey: "mddex.mcd1.community-publish.v1",
  schemas: communitySchemas[1],
  useCatalog: () => undefined,
  selectVariant: selectMcd1Variant,
  Preview,
  Equipment,
  Summary,
  LocalBuilds,
  saveCopy: async (build, name) =>
    void getMcd1Store().add({ ...cleanMcd1Build(build), name }),
};
