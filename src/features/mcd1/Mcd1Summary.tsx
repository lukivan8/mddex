import { Sparkles } from "lucide-react";
import { Art, Numbers, Properties } from "./Mcd1Parts";
import {
  MCD1_GEAR_SLOTS,
  mcd1BuildCost,
  mcd1BuiltInTier,
  mcd1Enchantment,
  mcd1Item,
  mcd1ItemPower,
  mcd1Numeral,
  mcd1TierEffect,
  mcd1WornItem,
  type Mcd1Build,
  type Mcd1BuiltInTier,
  type Mcd1Enchantment,
} from "./mcd1.build";
import { mcd1PowerText } from "./mcd1.power";
import { mcd1Survival, type Mcd1Source } from "./mcd1.survival";

export function Summary({ build }: { build: Mcd1Build }) {
  const groups = [
    ...MCD1_GEAR_SLOTS.flatMap((slot) => {
      const gear = build.gear[slot];
      const item = mcd1WornItem(gear);
      if (!gear || !item) return [];
      const picks: { pick: { slug: string; tier: Mcd1BuiltInTier }; source?: string }[] = [
        ...item.builtIn.map((slug) => ({
          pick: { slug, tier: mcd1BuiltInTier(item, slug) },
          source: "Built in",
        })),
        ...gear.enchantments.flatMap((pick) => (pick ? [{ pick }] : [])),
        ...(gear.gilded ? [{ pick: gear.gilded, source: "Gilded" }] : []),
      ];
      // One row per enchantment, with every place it comes from.
      const entries = new Map<
        string,
        { found: Mcd1Enchantment; from: { tier: Mcd1BuiltInTier; source?: string }[] }
      >();
      for (const { pick, source } of picks) {
        const found = mcd1Enchantment(slot, pick.slug);
        if (!found) continue;
        const entry = entries.get(pick.slug) ?? { found, from: [] };
        entry.from.push({ tier: pick.tier, source });
        entries.set(pick.slug, entry);
      }
      return [{ key: slot as string, item, power: mcd1ItemPower(build, slot), entries: [...entries.values()] }];
    }),
    ...build.artifacts.flatMap((slug, index) => {
      const item = mcd1Item(slug);
      return item
        ? [{ key: `artifact-${index}`, item, power: mcd1ItemPower(build, index), entries: [] }] : [];
    }),
  ];
  return (
    <>
      <div className="summary-topline">
        <span className="eyebrow">BUILD / SUMMARY</span>
        <div className="build-cost" aria-label="Build enchantment cost">
          <div className="build-cost-points">
            <span className="build-cost-icon">
              <img
                src="/cost-icons/enchantment-points.webp"
                srcSet="/cost-icons/enchantment-points.webp 1x, /cost-icons/enchantment-points@2x.webp 2x"
                alt="Enchantment points"
                width={40}
                height={40}
              />
            </span>
            <strong>{mcd1BuildCost(build)}</strong>
          </div>
        </div>
      </div>
      <h2 className="picker-title">Gear &amp; enchantments</h2>
      {!groups.length ? (
        <div className="summary-empty">
          <Sparkles size={24} strokeWidth={1.3} />
          <h2>No effects yet</h2>
          <p>Choose equipment and enchantments to see them here.</p>
        </div>
      ) : (
        <div className="build-summary">
          <Survival build={build} />
          {groups.map(({ key, item, power, entries }) => (
            <section className="summary-group" key={key} aria-label={item.name}>
              <h2>
                <span className="summary-art">
                  <Art item={item} />
                </span>
                {item.name}
              </h2>
              {power && (
                <p className="mcd1-strength">
                  {[`Power ${power}`, mcd1PowerText(item, power)]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
              <Properties item={item} power={power} className="mcd1-summary-properties" />
              <ul>
                {entries.map(({ found, from }) => (
                  <li className="summary-entry" key={found.slug}>
                    <span className="summary-art summary-enchantment-art">
                      <Art item={found} />
                    </span>
                    <div className="summary-copy">
                      <div className="summary-name">
                        <h3>{found.name}</h3>
                      </div>
                      {from.map(({ tier, source }, index) => (
                        <p key={index}>
                          {!found.exclusive && (
                            <span
                              className={`mcd1-tier ${source ? "unique-effect-label" : "muted"}`}
                              title={source}
                            >
                              {mcd1Numeral(tier)}
                            </span>
                          )}
                          <Numbers
                            text={mcd1TierEffect(found, tier) || found.description}
                          />
                        </p>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

function Sources({ label, sources }: { label: string; sources: Mcd1Source[] }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        {sources.length ? (
          <ul>
            {sources.map(({ key, name, entry }) => (
              <li key={key}>
                <span className="summary-art">
                  <Art item={entry} />
                </span>
                {name}
              </li>
            ))}
          </ul>
        ) : (
          <span className="muted">None</span>
        )}
      </dd>
    </div>
  );
}

/** What players compare builds by: damage reduction, healing and safety nets. */
function Survival({ build }: { build: Mcd1Build }) {
  const { always, alwaysFrom, active, activeFrom, activeEstimated, healing, defence } =
    mcd1Survival(build);
  return (
    <section className="summary-group" aria-label="Survival">
      <h2>Survival</h2>
      <dl className="mcd1-survival">
        <div>
          <dt>Damage reduction</dt>
          <dd>
            <strong className="summary-number">{always}%</strong>
            {alwaysFrom.length > 0 && (
              <span className="muted"> {alwaysFrom.join(", ")}</span>
            )}
          </dd>
        </div>
        {activeFrom.length > 0 && (
          <div>
            <dt>With artifacts active</dt>
            <dd>
              <strong className="summary-number">
                {activeEstimated && "≈ "}
                {active}%</strong>
              <span className="muted"> {activeFrom.join(", ")}</span>
            </dd>
          </div>
        )}
        <Sources label="Healing" sources={healing} />
        <Sources label="Also protects" sources={defence} />
      </dl>
    </section>
  );
}
