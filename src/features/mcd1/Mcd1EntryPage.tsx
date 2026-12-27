import { Button, buttonVariants } from "@heroui/react";
import { getRouteApi, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, ChevronRight, MapPin, Skull, Swords } from "lucide-react";
import { Fragment, useEffect, type ReactNode } from "react";
import { AppFooter } from "../../components/AppFooter";
import { AppHeader } from "../../components/AppHeader";
import { trackPage } from "../analytics/analytics.browser";
import { PowerInput } from "../catalog/PowerInput";
import "../catalog-details/catalog-detail.css";
import {
  equipMcd1Gear,
  MCD1_TIERS,
  mcd1Enchantment,
  mcd1EnchantmentCost,
  mcd1Item,
  mcd1Items,
  mcd1HasRolls,
  mcd1Numeral,
  mcd1TierEffect,
  setMcd1Artifact,
  type Mcd1Item,
} from "./mcd1.build";
import {
  MCD1_SLOT_LABELS,
  mcd1CatalogEntry,
  mcd1EnchantmentEntries,
  mcd1Fits,
  type Mcd1EnchantmentEntry,
} from "./mcd1.catalog";
import {
  MCD1_SOURCE_KINDS,
  mcd1ComboDamage,
  mcd1ComboTime,
  mcd1Family,
  mcd1HitDamage,
  type Mcd1ItemDetails,
  type Mcd1Source,
} from "./mcd1.details";
import { mcd1MaxPower, mcd1PowerText, mcd1Rounded } from "./mcd1.power";
import { getMcd1Store, useMcd1Saved } from "./mcd1.saved";
import { activeMcd1Build } from "./mcd1.store";
import { Mcd1Credit } from "./Mcd1Credit";
import { MCD1_ROLLS } from "./mcd1.mystery";
import { Art, builtInEnchantments, Numbers, Properties, Stats } from "./Mcd1Parts";
import "./mcd1.css";

const route = getRouteApi("/mcd1/catalog_/$slug");
/** The damage tables of the wiki centre on it, and numbers at power 1 say little. */
const DEFAULT_POWER = 100;
const SOURCE_TITLES = {
  mission: "Missions",
  merchant: "Merchants",
  ancient: "Ancient mobs",
  event: "Seasonal events",
} as const;

export function Mcd1EntryPage() {
  const { key, details } = route.useLoaderData();
  const found = mcd1CatalogEntry(key);
  useEffect(() => trackPage(`/mcd1/catalog/${key}`), [key]);
  if (found?.item && details)
    return <ItemPage key={key} item={found.item} details={details} />;
  if (found?.enchantment) return <EnchantmentPage enchantment={found.enchantment} />;
  return null;
}

function Page({
  name,
  kind,
  actions,
  aside,
  source,
  children,
}: {
  name: string;
  kind: string;
  actions?: ReactNode;
  aside: ReactNode;
  source: string;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <>
      <AppHeader active="collection" />
      <main id="main" className="shell catalog-detail mcd1-detail">
        <div className="detail-toolbar">
          <Link
            to="/mcd1/catalog"
            className="detail-back"
            onClick={(event) => {
              // Read on click: the server cannot know which list the visitor came from.
              const filters = router.state.location.state.mcd1Filters;
              if (!filters || event.metaKey || event.ctrlKey || event.shiftKey) return;
              event.preventDefault();
              void router.navigate({ to: "/mcd1/catalog", search: filters });
            }}
          >
            <ArrowLeft size={15} />
            Back to catalog
          </Link>
          {actions && <div className="detail-actions">{actions}</div>}
        </div>
        <div className="detail-title">
          <span className="eyebrow">{kind}</span>
          <h1>{name}</h1>
        </div>
        <div className="detail-dossier">
          <aside>{aside}</aside>
          <div>{children}</div>
        </div>
        <Mcd1Credit>
          <a href={source} target="_blank" rel="noopener noreferrer">
            {name} on the wiki
          </a>
        </Mcd1Credit>
      </main>
      <AppFooter />
    </>
  );
}

/** Goes to another entry and remembers the list the visit started from. */
function EntryLink({
  slug,
  className,
  children,
}: {
  slug: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <Link
      to="/mcd1/catalog/$slug"
      params={{ slug }}
      search={(old) => ({ power: old.power })}
      state={(old) => ({ mcd1Filters: old.mcd1Filters })}
      className={className}
    >
      {children}
    </Link>
  );
}
const ReferenceCard = ({ item, label }: { item: Mcd1Item; label: string }) => (
  <EntryLink slug={item.slug} className="detail-reference">
    <Art item={item} />
    <div>
      <small>{label}</small>
      <h3>{item.name}</h3>
    </div>
    <ChevronRight size={16} />
  </EntryLink>
);
const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <dt>{label}</dt>
    <dd>{children}</dd>
  </div>
);
const Runes = ({ runes }: { runes: string }) => (
  <span className="mcd1-runes" role="img" aria-label={`Runes ${[...runes].join(", ")}`}>
    {[...runes].map((rune, index) => (
      <img key={index} src={`/mcd1/places/rune-${rune.toLowerCase()}.png`} alt="" />
    ))}
  </span>
);

function ItemPage({ item, details }: { item: Mcd1Item; details: Mcd1ItemDetails }) {
  const { power = DEFAULT_POWER } = route.useSearch();
  const navigate = route.useNavigate();
  const builtIn = builtInEnchantments(item);
  const family = item.slot === "artifact" ? [] : mcd1Family(item);
  const { attacks, ammo, sources, runes, effect } = details;
  const strength = mcd1PowerText(item, power);
  const scaled = item.slot === "armor" || !!item.power;
  const kind =
    item.slot === "artifact"
      ? "Artifact"
      : `${MCD1_SLOT_LABELS[item.slot]} / ${item.family}`;
  return (
    <Page
      name={item.name}
      kind={kind}
      source={item.source_url}
      actions={
        <>
          {scaled && (
            <PowerInput
              power={power}
              max={mcd1MaxPower(item.slot)}
              onChange={(value) =>
                void navigate({
                  search: { power: value === DEFAULT_POWER ? undefined : value },
                  state: true,
                  replace: true,
                  resetScroll: false,
                })
              }
            />
          )}
          <AddToBuild item={item} />
        </>
      }
      aside={
        <>
          <div className="detail-art">
            <Art item={item} />
          </div>
          {item.description && <blockquote>“{item.description}”</blockquote>}
          {builtIn.map((entry) => (
            <EntryLink
              key={entry.slug}
              className="detail-effect"
              slug={
                mcd1EnchantmentEntries.find(
                  (other) =>
                    other.entry.slug === entry.slug && other.slots.includes(entry.slot),
                )!.key
              }
            >
              <Art item={entry} />
              <div>
                <small>Built in</small>
                <h3>
                  {entry.name}
                  {!entry.exclusive && ` ${mcd1Numeral(entry.tier)}`}
                </h3>
                <p>
                  <Numbers text={mcd1TierEffect(entry, entry.tier) || entry.description} />
                </p>
              </div>
            </EntryLink>
          ))}
          {family.length > 0 && (
            <section>
              <h2>{item.slot === "armor" ? "Armor family" : "Weapon family"}</h2>
              {family.map((entry) => (
                <ReferenceCard
                  key={entry.slug}
                  item={entry}
                  label={entry.unique ? "Unique variant" : "Base item"}
                />
              ))}
            </section>
          )}
        </>
      }
    >
      <section>
        <h2>
          <Swords size={17} />
          Stats
        </h2>
        {effect && <p className="mcd1-effect">{effect}</p>}
        <Stats item={item} />
        <dl className="detail-stats">
          {attacks.length > 0 ? (
            <>
              <Fact label="Combo">
                {attacks.at(-1)!.to === 1 ? "1 hit" : `${attacks.at(-1)!.to} hits`} in{" "}
                {Number(mcd1ComboTime(attacks).toFixed(2))}&nbsp;s
              </Fact>
              <Fact label={`Full combo damage at power ${power}`}>
                ≈ {mcd1Rounded(mcd1ComboDamage(item, attacks, power))}
              </Fact>
            </>
          ) : (
            strength && <Fact label={`At power ${power}`}>{strength}</Fact>
          )}
          {ammo && <Fact label="Starting arrows">{ammo}</Fact>}
          <Fact label="Runes for ancient hunts">
            <Runes runes={runes} />
          </Fact>
          {item.soul && (
            <Fact label="Soul enchantments">
              {mcd1HasRolls(item) ? "Only with +50% souls gathered" : "Accepted"}
            </Fact>
          )}
        </dl>
        <Properties item={item} power={power} all />
      </section>
      {mcd1HasRolls(item) && (
        <section>
          <h2>Random effects</h2>
          {[false, true].map((drawback) => (
            <div className="detail-loot-group" key={String(drawback)}>
              <h3>{drawback ? "Sometimes one drawback" : "Two of these"}</h3>
              <ul className={`mcd1-roll-list ${drawback ? "drawback" : "bonus"}`}>
                {MCD1_ROLLS.filter((roll) => !!roll.drawback === drawback).map(
                  ({ slug, text }) => (
                    <li key={slug}>
                      <span>
                        <Numbers text={text} />
                      </span>
                    </li>
                  ),
                )}
              </ul>
            </div>
          ))}
        </section>
      )}
      {attacks.length > 0 && (
        <section>
          <h2>Moveset</h2>
          <div className="detail-table-scroll">
            <table aria-label="Attack values">
              <thead>
                <tr>
                  <th>Attack</th>
                  <th>Damage</th>
                  <th>Time</th>
                  <th>Area</th>
                  <th>Splash loss</th>
                  <th>Knockback</th>
                </tr>
              </thead>
              <tbody>
                {attacks.map((attack) => (
                  <tr key={attack.from}>
                    <th>
                      Hit {attack.from}
                      {attack.to > attack.from && `–${attack.to}`}
                    </th>
                    <td className="detail-gold">
                      ≈ {mcd1Rounded(mcd1HitDamage(item, attacks, attack, power))}
                    </td>
                    <td>{attack.time} s</td>
                    <td>{attack.area}</td>
                    <td>{attack.dropOff}</td>
                    <td>{attack.knockback}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {sources.length > 0 && (
        <section>
          <h2>
            <MapPin size={17} />
            Where to find it
          </h2>
          {MCD1_SOURCE_KINDS.map((group) => {
            const list = sources.filter((source) => source.kind === group);
            if (!list.length) return null;
            return (
              <div className="detail-loot-group" key={group}>
                <h3>{SOURCE_TITLES[group]}</h3>
                <div className="detail-sources">
                  {list.map((source) => (
                    <Source key={source.slug} source={source} />
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      )}
    </Page>
  );
}

function Source({ source }: { source: Mcd1Source }) {
  const notes = [
    source.dlc && `${source.dlc} DLC`,
    source.difficulty && `${source.difficulty}${source.difficulty === "Adventure" ? " or higher" : ""}`,
    source.daily && "Daily trials only",
    source.kind === "event" && "Ended",
  ].filter(Boolean);
  return (
    <div className={`detail-source ${source.kind}`}>
      {source.image ? <Art item={source} /> : <Skull size={28} aria-hidden="true" />}
      <div>
        <h3>{source.name}</h3>
        {notes.length > 0 && <p className="detail-reference-note">{notes.join(" · ")}</p>}
      </div>
      {source.runes && <Runes runes={source.runes} />}
    </div>
  );
}

/** Puts the item into the build that is open in the builder, and says what it replaces. */
function AddToBuild({ item }: { item: Mcd1Item }) {
  const navigate = route.useNavigate();
  const snapshot = useMcd1Saved();
  // Saved builds are in the browser, so the server draws the button in its usual state.
  if (!snapshot) return <Button isDisabled>Add to build</Button>;
  const build = activeMcd1Build(snapshot.saved);
  const { slot, slug } = item;
  const free = build.artifacts.indexOf(null);
  const equipped =
    slot === "artifact" ? build.artifacts.includes(slug) : build.gear[slot]?.item === slug;
  if (equipped || (slot === "artifact" && free < 0))
    return (
      <Link to="/mcd1/build" className={buttonVariants({ variant: "secondary" })}>
        {equipped ? "In your build" : "Artifact slots are full"}
      </Link>
    );
  const replaced = slot === "artifact" ? undefined : mcd1Item(build.gear[slot]?.item);
  return (
    <Button
      onPress={() => {
        getMcd1Store().update(build.id, (old) =>
          slot === "artifact"
            ? setMcd1Artifact(old, free, slug)
            : equipMcd1Gear(old, slot, slug),
        );
        void navigate({ to: "/mcd1/build", search: {} });
      }}
    >
      {replaced ? `Replace ${replaced.name}` : "Add to build"}
    </Button>
  );
}

function EnchantmentPage({ enchantment }: { enchantment: Mcd1EnchantmentEntry }) {
  const { entry, slots } = enchantment;
  const carriers = mcd1Items.filter(
    (item) =>
      item.slot !== "artifact" &&
      slots.includes(item.slot) &&
      item.builtIn.includes(entry.slug) &&
      mcd1Enchantment(item.slot, entry.slug),
  );
  return (
    <Page
      name={entry.name}
      kind={`Enchantment / ${mcd1Fits(enchantment)}`}
      source={entry.source_url}
      aside={
        <>
          <div className="detail-art">
            <Art item={entry} />
          </div>
          <blockquote>“{entry.description}”</blockquote>
        </>
      }
    >
      {!entry.exclusive && (
        <section>
          <h2>Tiers</h2>
          <div className="detail-table-scroll">
            <table aria-label="Tiers">
              <thead>
                <tr>
                  <th>Tier</th>
                  <th>Effect</th>
                  <th>Points</th>
                  <th>On gilded gear</th>
                </tr>
              </thead>
              <tbody>
                {MCD1_TIERS.map((tier) => (
                  <tr key={tier}>
                    <th>{mcd1Numeral(tier)}</th>
                    <td className="detail-tier-text">
                      <Numbers text={mcd1TierEffect(entry, tier)} />
                    </td>
                    {[false, true].map((gilded) => (
                      <Fragment key={String(gilded)}>
                        <td>{mcd1EnchantmentCost(entry.powerful, gilded, tier)}</td>
                      </Fragment>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <section>
        <h2>Rules</h2>
        <dl className="detail-stats">
          <Fact label="Fits">{mcd1Fits(enchantment)}</Fact>
          <Fact label="Kind">
            {entry.exclusive ? "Only built in" : entry.powerful ? "Powerful" : "Common"}
          </Fact>
          {!entry.exclusive && (
            <Fact label="Twice on one item">{entry.stackable ? "Yes" : "No"}</Fact>
          )}
          {entry.soul && <Fact label="Needs">Soul gear</Fact>}
        </dl>
      </section>
      {carriers.length > 0 && (
        <section>
          <h2>Built into</h2>
          <div className="detail-related-grid">
            {carriers.map((item) => (
              <ReferenceCard
                key={item.slug}
                item={item}
                label={item.slot === "artifact" ? "" : MCD1_SLOT_LABELS[item.slot]}
              />
            ))}
          </div>
        </section>
      )}
    </Page>
  );
}
