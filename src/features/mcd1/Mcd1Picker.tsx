import { useEffect, useRef, useState } from "react";
import {
  Button,
  SearchField,
  ToggleButton,
  ToggleButtonGroup,
} from "@heroui/react";
import { ArrowRight, Check, Minus, Plus, X } from "lucide-react";
import {
  Art,
  builtInEnchantments,
  EnchantmentSlots,
  FilterCheckbox,
  Numbers,
  Properties,
  SLOT_LABELS,
  Stats,
  weaponTraits,
} from "./Mcd1Parts";
import {
  enchantMcd1Gear,
  equipMcd1Gear,
  MCD1_TIERS,
  mcd1EnchantmentCost,
  mcd1EnchantmentIssue,
  mcd1Enchantments,
  mcd1HasRolls,
  mcd1Item,
  mcd1ItemPower,
  mcd1Items,
  mcd1Numeral,
  mcd1TierEffect,
  mcd1WornItem,
  nextMcd1Item,
  setMcd1Artifact,
  setMcd1Roll,
  type Mcd1Build,
  type Mcd1Enchantment,
  type Mcd1Item,
  type Mcd1Target,
  type Mcd1Tier,
} from "./mcd1.build";
import {
  mcd1BaseOf,
  mcd1ByName,
  mcd1ByType,
  mcd1ItemText,
  mcd1Matcher,
  mcd1UsesSouls,
} from "./mcd1.search";
import {
  MCD1_DRAWBACK,
  MCD1_ROLL_LABELS,
  MCD1_ROLLS,
  mcd1Roll,
  mcd1RollFits,
  mcd1RollTone,
} from "./mcd1.mystery";
import { mcd1PowerText } from "./mcd1.power";

export function targetTitle(build: Mcd1Build, target: Mcd1Target) {
  if (target.kind === "artifact") return `Choose Artifact ${target.index + 1}`;
  if (target.kind === "gear") return `Choose ${SLOT_LABELS[target.slot]}`;
  const name =
    mcd1Item(build.gear[target.slot]?.item)?.name ?? SLOT_LABELS[target.slot];
  if (target.kind === "roll")
    return `Choose ${MCD1_ROLL_LABELS[target.index]} for ${name}`;
  return target.kind === "gilded"
    ? `Choose Gilded Enchantment for ${name}`
    : `Choose Enchantment ${target.index + 1} for ${name}`;
}

/** Remounted for every target, so search and filters start clean. */
export function Picker({
  build,
  target,
  focus,
  onTarget,
  onPick,
}: {
  build: Mcd1Build;
  target: Mcd1Target;
  focus?: "search" | "slot";
  onTarget: (target: Mcd1Target) => void;
  onPick: (update: (build: Mcd1Build) => Mcd1Build, advance: boolean) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!focus) return;
    root.current
      ?.querySelector<HTMLElement>(
        focus === "search" ? "input" : ".mcd1-flow [aria-pressed=true]",
      )
      ?.focus({ preventScroll: true });
    // Only when the picker opens on a new slot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const following = nextMcd1Item(target);
  const gearTarget: Mcd1Target | undefined =
    target.kind === "artifact" ? undefined : { kind: "gear", slot: target.slot };
  const slotItem =
    target.kind === "artifact"
      ? undefined
      : mcd1Item(build.gear[target.slot]?.item);
  return (
    <div ref={root} className="mcd1-picker">
      <div className="mcd1-flow" role="group" aria-label="Slots of this item">
        {target.kind === "artifact"
          ? build.artifacts.map((slug, index) => {
              const item = mcd1Item(slug);
              const active = target.index === index;
              return (
                <button
                  key={index}
                  type="button"
                  className={`modifier-button mcd1-flow-item ${active ? "active" : ""}`}
                  aria-label={`Go to artifact ${index + 1}: ${item?.name ?? "empty"}`}
                  aria-pressed={active}
                  onClick={() => onTarget({ kind: "artifact", index })}
                >
                  <span className="modifier-art">
                    {item ? <Art item={item} /> : <Plus size={16} />}
                  </span>
                </button>
              );
            })
          : gearTarget && (
              <>
                <button
                  type="button"
                  className={`modifier-button mcd1-flow-item ${target.kind === "gear" ? "active" : ""}`}
                  aria-label={`Go to item: ${slotItem?.name ?? "empty"}`}
                  aria-pressed={target.kind === "gear"}
                  onClick={() => onTarget(gearTarget)}
                >
                  <span className="modifier-art">
                    {slotItem ? <Art item={slotItem} /> : <Plus size={16} />}
                  </span>
                </button>
                {mcd1HasRolls(slotItem) &&
                  MCD1_ROLL_LABELS.map((label, index) => {
                    const active = target.kind === "roll" && target.index === index;
                    const roll = mcd1Roll(build.gear.armor?.rolls?.[index]);
                    return (
                      <button
                        key={label}
                        type="button"
                        className={`modifier-button mcd1-flow-item mcd1-flow-roll ${active ? "active" : ""} ${roll ? mcd1RollTone(roll) : ""}`}
                        aria-label={`Go to ${label.toLowerCase()}: ${roll?.text ?? "empty"}`}
                        aria-pressed={active}
                        title={roll?.text ?? label}
                        onClick={() => onTarget({ kind: "roll", slot: "armor", index })}
                      >
                        {roll ? (
                          <Check size={16} aria-hidden="true" />
                        ) : index === MCD1_DRAWBACK ? (
                          <Minus size={16} aria-hidden="true" />
                        ) : (
                          <Plus size={16} aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                <EnchantmentSlots
                  build={build}
                  slot={target.slot}
                  target={target}
                  onTarget={onTarget}
                  prefix="Go to"
                />
              </>
            )}
        {following && (
          <Button size="sm" variant="ghost" onPress={() => onTarget(following)}>
            {following.kind === "gear" ? SLOT_LABELS[following.slot] : "Artifacts"}
            <ArrowRight size={14} />
          </Button>
        )}
      </div>
      {target.kind === "roll" ? (
        <RollPicker build={build} index={target.index} onPick={onPick} />
      ) : target.kind === "enchantment" || target.kind === "gilded" ? (
        <EnchantmentPicker build={build} target={target} onPick={onPick} />
      ) : (
        <ItemPicker build={build} target={target} onPick={onPick} />
      )}
    </div>
  );
}

function PickerSearch({
  label,
  value,
  onChange,
  onEnter,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onEnter: () => void;
}) {
  return (
    <SearchField
      aria-label={`Search ${label}`}
      value={value}
      onChange={onChange}
      onSubmit={(text) => {
        if (text.trim()) onEnter();
      }}
    >
      <SearchField.Group>
        <SearchField.SearchIcon />
        <SearchField.Input placeholder={`Search ${label}…`} />
        <SearchField.ClearButton />
      </SearchField.Group>
    </SearchField>
  );
}

function Filters({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="picker-types">
      <ToggleButtonGroup
        aria-label={label}
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[value]}
        onSelectionChange={(keys) => onChange(String([...keys][0]))}
      >
        {["All", ...options].map((option) => (
          <ToggleButton key={option} id={option}>
            {option}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </div>
  );
}

function PickerMeta({
  count,
  noun,
  query,
  onClear,
}: {
  count: number;
  noun: string;
  query: string;
  onClear?: () => void;
}) {
  return (
    <div className="picker-meta">
      <span role="status">
        {count} compatible {noun}
        {count === 1 ? "" : "s"}
        {query.trim() && count > 0 && " · Enter picks the first"}
      </span>
      {onClear && (
        <Button variant="ghost" size="sm" onPress={onClear}>
          <X size={13} />
          Clear selected slot
        </Button>
      )}
    </div>
  );
}

function EnchantmentPicker({
  build,
  target,
  onPick,
}: {
  build: Mcd1Build;
  target: Extract<Mcd1Target, { kind: "enchantment" | "gilded" }>;
  onPick: (update: (build: Mcd1Build) => Mcd1Build, advance: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const gear = build.gear[target.slot];
  if (!gear) return <p className="muted">Choose an item for this slot first.</p>;
  const position = target.kind === "gilded" ? "gilded" : target.index;
  const chosen = position === "gilded" ? gear.gilded : gear.enchantments[position];
  const matches = mcd1Matcher(query);
  const soulGear = !!mcd1WornItem(gear)?.soul;
  const list = mcd1Enchantments
    .filter(
      (entry) =>
        entry.slot === target.slot &&
        !entry.exclusive &&
        (soulGear || !entry.soul) &&
        (filter === "All" ||
          (filter === "Soul" && entry.soul) ||
          (filter === "Powerful" && entry.powerful) ||
          (filter === "Common" && !entry.powerful)) &&
        matches(entry.name, entry.description, entry.tierText),
    )
    .map((entry) => ({
      entry,
      name: entry.name,
      issue: mcd1EnchantmentIssue(entry, gear, position),
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
    .sort(mcd1ByName(query.toLowerCase().trim()))
    .sort((a, b) => Number(!!a.issue) - Number(!!b.issue));
  const available = list.filter(({ issue }) => !issue);
  const select = (entry: Mcd1Enchantment, tier: Mcd1Tier) =>
    onPick(
      (old) =>
        enchantMcd1Gear(old, target.slot, position, { slug: entry.slug, tier }),
      // Changing the tier of what is already here should not jump away.
      chosen?.slug !== entry.slug,
    );
  return (
    <div className="catalog-picker">
      <PickerSearch
        label="enchantments"
        value={query}
        onChange={setQuery}
        onEnter={() => {
          if (available[0]) select(available[0].entry, 3);
        }}
      />
      <Filters
        label="Enchantment type"
        options={["Common", "Powerful", ...(soulGear ? ["Soul"] : [])]}
        value={filter}
        onChange={setFilter}
      />
      <PickerMeta
        count={available.length}
        noun="enchantment"
        query={query}
        onClear={
          chosen
            ? () =>
                onPick(
                  (old) => enchantMcd1Gear(old, target.slot, position, null),
                  false,
                )
            : undefined
        }
      />
      <div className="picker-results">
        {list.map(({ entry, issue }) => (
          <EnchantmentRow
            key={entry.slug}
            entry={entry}
            issue={issue}
            tier={chosen?.slug === entry.slug ? chosen.tier : undefined}
            // The gilded enchantment is free; the others cost more beside it.
            free={position === "gilded"}
            gilded={!!gear.gilded}
            onSelect={(tier) => select(entry, tier)}
          />
        ))}
      </div>
      {!list.length && <p className="muted">No matching enchantments.</p>}
    </div>
  );
}

function RollPicker({
  build,
  index,
  onPick,
}: {
  build: Mcd1Build;
  index: number;
  onPick: (update: (build: Mcd1Build) => Mcd1Build, advance: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const gear = build.gear.armor;
  if (!mcd1HasRolls(mcd1Item(gear?.item)))
    return <p className="muted">Only Mystery Armor has random effects.</p>;
  const chosen = gear?.rolls?.[index];
  const matches = mcd1Matcher(query);
  const list = MCD1_ROLLS.filter(
    (roll) =>
      mcd1RollFits(roll, index) &&
      (roll.slug === chosen || !gear?.rolls?.includes(roll.slug)) &&
      matches(roll.text),
  );
  const select = (slug: string | null) =>
    onPick((old) => setMcd1Roll(old, index, slug), !!slug);
  return (
    <div className="catalog-picker">
      <PickerSearch
        label="effects"
        value={query}
        onChange={setQuery}
        onEnter={() => {
          if (list[0]) select(list[0].slug);
        }}
      />
      <PickerMeta
        count={list.length}
        noun={index === MCD1_DRAWBACK ? "drawback" : "effect"}
        query={query}
        onClear={chosen ? () => select(null) : undefined}
      />
      <div
        className={`picker-results mcd1-roll-results ${index === MCD1_DRAWBACK ? "drawback" : "bonus"}`}
      >
        {list.map(({ slug, text }) => (
          <Button
            key={slug}
            variant="ghost"
            className={`picker-result ${slug === chosen ? "active" : ""}`}
            aria-label={`Choose ${text}`}
            aria-pressed={slug === chosen}
            onPress={() => select(slug)}
          >
            <span className="picker-result-copy">
              <span className="picker-description">
                <span>
                  <Numbers text={text} />
                </span>
              </span>
            </span>
            {slug === chosen && <Check size={15} aria-hidden="true" />}
          </Button>
        ))}
      </div>
      {!list.length && <p className="muted">No matching effects.</p>}
    </div>
  );
}

function ItemPicker({
  build,
  target,
  onPick,
}: {
  build: Mcd1Build;
  target: Extract<Mcd1Target, { kind: "gear" | "artifact" }>;
  onPick: (update: (build: Mcd1Build) => Mcd1Build, advance: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const [uniqueOnly, setUniqueOnly] = useState(false);
  const [soulOnly, setSoulOnly] = useState(false);
  const artifact = target.kind === "artifact";
  const power = mcd1ItemPower(build, artifact ? target.index : target.slot);
  const selected = artifact
    ? build.artifacts[target.index]
    : build.gear[target.slot]?.item;
  const matches = mcd1Matcher(query);
  const text = query.toLowerCase().trim();
  const found = mcd1Items.filter(
      (item) =>
        item.slot === (artifact ? "artifact" : target.slot) &&
        (!uniqueOnly || item.unique) &&
        (!soulOnly || mcd1UsesSouls(item)) &&
        matches(...mcd1ItemText(item)),
  );
  const groups = artifact
    ? [{ name: "", items: found.sort(mcd1ByName(text)) }]
    : mcd1ByType(found, text);
  const list = groups.flatMap(({ items }) => items);
  const update = (slug: string | null) => (old: Mcd1Build) =>
    artifact
      ? setMcd1Artifact(old, target.index, slug)
      : equipMcd1Gear(old, target.slot, slug);
  return (
    <div className="catalog-picker">
      <PickerSearch
        label="items"
        value={query}
        onChange={setQuery}
        onEnter={() => {
          if (list[0]) onPick(update(list[0].slug), true);
        }}
      />
      <div className="mcd1-item-filters" role="group" aria-label="Show only">
        {!artifact && (
          <FilterCheckbox label="Unique" checked={uniqueOnly} onChange={setUniqueOnly} />
        )}
        <FilterCheckbox label="Soul" checked={soulOnly} onChange={setSoulOnly} />
      </div>
      <PickerMeta
        count={list.length}
        noun="item"
        query={query}
        onClear={selected ? () => onPick(update(null), false) : undefined}
      />
      {groups.map(({ name, items }) => (
        <section
          key={name}
          className={name ? "mcd1-type" : undefined}
          aria-label={name || undefined}
        >
          {name && items[0] && <TypeHeading base={mcd1BaseOf(items[0])} name={name} />}
          <div className="picker-results">
            {items.map((item) => (
              <ItemRow
                key={item.slug}
                item={item}
                power={power}
                selected={selected === item.slug}
                onSelect={() => onPick(update(item.slug), true)}
              />
            ))}
          </div>
        </section>
      ))}
      {!list.length && <p className="muted">No matching items.</p>}
    </div>
  );
}

function TypeHeading({ name, base }: { name: string; base: Mcd1Item }) {
  const traits = weaponTraits(base);
  return (
    <header className="mcd1-type-heading">
      <h3>
        {name}
        {traits.length > 0 && <span className="muted"> {traits.join(" · ")}</span>}
      </h3>
      <Stats item={base} />
    </header>
  );
}

function ItemRow({
  item,
  power,
  selected,
  onSelect,
}: {
  item: Mcd1Item;
  power?: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const builtIn = builtInEnchantments(item);
  const strength = mcd1PowerText(item, power);
  const kind = [
    // Said once: usually a "+1 Soul gathering" line already does.
    item.soul && !item.properties.some(({ text }) => /soul/i.test(text)) && "Soul",
    item.event && "Event",
  ].filter(Boolean);
  return (
    <div className="picker-result-row">
      <Button
        variant="ghost"
        className={`picker-result ${selected ? "active" : ""}`}
        aria-label={`Equip ${item.name}`}
        aria-pressed={selected}
        onPress={onSelect}
      >
        <span className="picker-art">
          <Art item={item} />
        </span>
        <span className="picker-result-copy">
          <span
            className="picker-result-name"
            style={builtIn.length ? { paddingRight: builtIn.length * 36 + 8, minHeight: 32 } : undefined}
          >
            <strong>{item.name}</strong>
            {selected && <Check size={15} aria-hidden="true" />}
          </span>
          {kind.length > 0 && <span className="muted">{kind.join(" · ")}</span>}
          {/* Every armor has the same health, so it says nothing here. */}
          {strength && item.slot !== "armor" && (
            <span className="mcd1-strength">{strength}</span>
          )}
          <Properties item={item} power={power} traits={false} />
          {String(item.stats) !== String(mcd1BaseOf(item).stats) && <Stats item={item} />}
        </span>
      </Button>
      {builtIn.length > 0 && (
        <span className="mcd1-built-in-icons">
          {builtIn.map((entry) => (
            <span
              key={entry.slug}
              role="img"
              className="picker-unique-icon"
              aria-label={`Built in: ${entry.name}`}
              title={`${entry.name}: ${mcd1TierEffect(entry, entry.tier) || entry.description}`}
            >
              <Art item={entry} />
            </span>
          ))}
        </span>
      )}
    </div>
  );
}

function EnchantmentRow({
  entry,
  issue,
  tier,
  free,
  gilded,
  onSelect,
}: {
  entry: Mcd1Enchantment;
  issue?: string;
  tier?: Mcd1Tier;
  free: boolean;
  gilded: boolean;
  onSelect: (tier: Mcd1Tier) => void;
}) {
  const [preview, setPreview] = useState<Mcd1Tier>();
  const shown = preview ?? tier ?? 3;
  const cost = mcd1EnchantmentCost(entry.powerful, gilded, shown);
  const kind = [
    entry.powerful && "Powerful",
    entry.soul && "Soul",
    !free && `${cost} points`,
  ].filter(Boolean);
  return (
    <div className="picker-result-row">
      <Button
        variant="ghost"
        className={`picker-result ${tier ? "active" : ""}`}
        isDisabled={!!issue}
        aria-label={`Equip ${entry.name}`}
        aria-pressed={!!tier}
        onPress={() => onSelect(tier ?? 3)}
      >
        <span className="picker-art">
          <Art item={entry} />
        </span>
        <span className="picker-result-copy">
          <span className="picker-result-name with-tiers">
            <strong>{entry.name}</strong>
          </span>
          {kind.length > 0 && <span className="muted">{kind.join(" · ")}</span>}
          <span className="picker-description">
            <Numbers text={mcd1TierEffect(entry, shown)} />
          </span>
          {issue && <span className="mcd1-reason">{issue}</span>}
        </span>
      </Button>
      {!issue && (
        <div className="picker-tiers" role="group" aria-label={`${entry.name} tier`}>
          {MCD1_TIERS.map((value) => (
            <button
              key={value}
              type="button"
              className="tier-button"
              aria-label={`Select ${entry.name} tier ${mcd1Numeral(value)}`}
              aria-pressed={tier === value}
              onPointerEnter={(event) => {
                if (event.pointerType !== "touch") setPreview(value);
              }}
              onPointerLeave={() => setPreview(undefined)}
              onFocus={() => setPreview(value)}
              onBlur={() => setPreview(undefined)}
              onClick={() => onSelect(value)}
            >
              {mcd1Numeral(value)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
