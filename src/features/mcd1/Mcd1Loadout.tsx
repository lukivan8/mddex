import { useEffect, useState, type ReactNode } from "react";
import { Button, Tooltip } from "@heroui/react";
import { Plus, X } from "lucide-react";
import {
  Art,
  builtInEnchantments,
  EnchantmentSlots,
  sameTarget,
  SLOT_LABELS,
} from "./Mcd1Parts";
import {
  enchantMcd1Gear,
  equipMcd1Gear,
  MCD1_GEAR_SLOTS,
  mcd1HasRolls,
  mcd1Item,
  mcd1ItemPower,
  mcd1Numeral,
  mcd1TierEffect,
  setMcd1Artifact,
  setMcd1ItemPower,
  type Mcd1Build,
  type Mcd1GearSlot,
  type Mcd1Item,
  type Mcd1Place,
  type Mcd1Target,
} from "./mcd1.build";
import { MCD1_ROLL_LABELS, mcd1Roll, mcd1RollTone } from "./mcd1.mystery";
import { mcd1MaxPower } from "./mcd1.power";

type Change = (update: (build: Mcd1Build) => Mcd1Build) => void;
type BoardProps = {
  build: Mcd1Build;
  target?: Mcd1Target;
  onTarget: (target: Mcd1Target) => void;
  onChange: Change;
};

/** The same board as the MCD2 build maker (BuildBoard), with MCD1 slots. */
export function Loadout(props: BoardProps) {
  return (
    <>
      <div className="build-board mcd1-board" aria-label="Loadout equipment">
        <section>
          <h2 className="board-section-title">Weapons</h2>
          <div className="weapon-slots">
            <GearCard {...props} slot="melee" />
            <GearCard {...props} slot="ranged" />
          </div>
        </section>
        <section>
          <h2 className="board-section-title">Armor</h2>
          <GearCard {...props} slot="armor" />
        </section>
        <section>
          <h2 className="board-section-title">Artifacts</h2>
          <div className="trinket-slots artifact-slots">
            {props.build.artifacts.map((slug, index) => {
              const own: Mcd1Target = { kind: "artifact", index };
              return (
                <SlotCard
                  key={index}
                  label={`Artifact ${index + 1}`}
                  item={mcd1Item(slug)}
                  power={mcd1ItemPower(props.build, index)}
                  active={!!props.target && sameTarget(props.target, own)}
                  onChoose={() => props.onTarget(own)}
                  onClear={() =>
                    props.onChange((old) => setMcd1Artifact(old, index, null))
                  }
                />
              );
            })}
          </div>
        </section>
      </div>
      <PowerInputs key={props.build.id} {...props} />
    </>
  );
}

function SlotCard({
  label,
  item,
  power,
  active,
  onChoose,
  onClear,
  children,
}: {
  label: string;
  item?: Mcd1Item;
  power?: number;
  active: boolean;
  onChoose: () => void;
  onClear: () => void;
  children?: ReactNode;
}) {
  return (
    <div className={`gear-slot ${item ? "equipped" : ""} ${active ? "active" : ""}`}>
      <button
        type="button"
        className="gear-select"
        aria-label={`Choose ${label}${item ? `: ${item.name}` : ""}`}
        aria-pressed={active}
        onClick={onChoose}
      >
        <span className="gear-art">
          {item ? <Art item={item} /> : <Plus size={22} />}
          {item && power && (
            <span className="gear-power" aria-label={`Power ${power}`}>
              {power}
            </span>
          )}
        </span>
        <span className="gear-copy">
          <span className="eyebrow">{label}</span>
          <span className="gear-name">{item?.name ?? "Choose item"}</span>
        </span>
      </button>
      {item && (
        <Button
          isIconOnly
          size="sm"
          variant="ghost"
          className="gear-clear"
          aria-label={`Clear ${label}`}
          onPress={onClear}
        >
          <X size={13} />
        </Button>
      )}
      {children}
    </div>
  );
}

function GearCard({
  build,
  slot,
  target,
  onTarget,
  onChange,
}: BoardProps & { slot: Mcd1GearSlot }) {
  const item = mcd1Item(build.gear[slot]?.item);
  const builtIn = builtInEnchantments(item);
  const own: Mcd1Target = { kind: "gear", slot };
  return (
    <SlotCard
      label={SLOT_LABELS[slot]}
      item={item}
      power={mcd1ItemPower(build, slot)}
      active={!!target && sameTarget(target, own)}
      onChoose={() => onTarget(own)}
      onClear={() => onChange((old) => equipMcd1Gear(old, slot, null))}
    >
      <div className={`gear-modifiers ${builtIn.length ? "with-enchantment" : ""}`}>
        <div className="gear-modifier-group gear-enchantments">
          <EnchantmentSlots
            build={build}
            slot={slot}
            target={target}
            onTarget={onTarget}
            prefix={SLOT_LABELS[slot]}
            onRemove={(position) =>
              onChange((old) => enchantMcd1Gear(old, slot, position, null))
            }
          />
        </div>
        {builtIn.length > 0 && (
          <div className="gear-modifier-group">
            {builtIn.map((entry) => (
              <Tooltip delay={150} key={entry.slug}>
                <Tooltip.Trigger<"button">
                  render={(props) => (
                    <button
                      {...props}
                      type="button"
                      className="modifier-button effect unique-effect"
                      aria-label={`${SLOT_LABELS[slot]} built-in enchantment: ${entry.name} (locked)`}
                      onClick={() => onTarget(own)}
                    >
                      <span className="modifier-art">
                        <Art item={entry} />
                      </span>
                      {!entry.exclusive && (
                        <span className="modifier-tier" aria-hidden="true">
                          {mcd1Numeral(entry.tier)}
                        </span>
                      )}
                    </button>
                  )}
                />
                <Tooltip.Content>
                  {entry.name}
                  {!entry.exclusive && ` · Tier ${mcd1Numeral(entry.tier)}`} · Built in (locked)
                  <br />
                  {mcd1TierEffect(entry, entry.tier) || entry.description}
                </Tooltip.Content>
              </Tooltip>
            ))}
          </div>
        )}
      </div>
      {slot === "armor" && mcd1HasRolls(item) && (
        <div className="mcd1-rolls" role="group" aria-label="Random effects">
          {MCD1_ROLL_LABELS.map((label, index) => {
            const next: Mcd1Target = { kind: "roll", slot, index };
            const roll = mcd1Roll(build.gear.armor?.rolls?.[index]);
            return (
              <button
                key={label}
                type="button"
                className={roll ? mcd1RollTone(roll) : "muted"}
                aria-label={`Armor ${label.toLowerCase()}: ${roll?.text ?? "empty"}`}
                aria-pressed={!!target && sameTarget(target, next)}
                onClick={() => onTarget(next)}
              >
                {roll?.text ?? `+ ${label}`}
              </button>
            );
          })}
        </div>
      )}
    </SlotCard>
  );
}

/** Optional, and out of the way until opened, like in the MCD2 build maker. */
function PowerInputs({ build, onChange }: BoardProps) {
  const places: { place: Mcd1Place; label: string; item?: Mcd1Item }[] = [
    ...MCD1_GEAR_SLOTS.map((slot) => ({
      place: slot,
      label: SLOT_LABELS[slot],
      item: mcd1Item(build.gear[slot]?.item),
    })),
    ...build.artifacts.map((slug, index) => ({
      place: index,
      label: `Artifact ${index + 1}`,
      item: mcd1Item(slug),
    })),
  ];
  return (
    <details className="build-power-controls">
      <summary>Set item power</summary>
      <div className="build-power-grid">
        {places.map(({ place, label, item }) => (
          <PowerInput
            key={place}
            label={label}
            value={mcd1ItemPower(build, place)}
            max={mcd1MaxPower(typeof place === "number" ? "artifact" : place)}
            disabled={!item}
            onChange={(power) =>
              onChange((old) => setMcd1ItemPower(old, place, power))
            }
          />
        ))}
      </div>
    </details>
  );
}

function PowerInput({
  label,
  value,
  max,
  disabled,
  onChange,
}: {
  label: string;
  value?: number;
  max: number;
  disabled: boolean;
  onChange: (power: number | null) => void;
}) {
  const saved = value === undefined ? "" : String(value);
  const [draft, setDraft] = useState(saved);
  useEffect(() => setDraft(saved), [saved]);
  return (
    <label>
      <span>{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        step={1}
        placeholder="Not set"
        aria-label={`${label} power`}
        disabled={disabled}
        value={draft}
        onChange={(event) => {
          const next = event.currentTarget.value;
          setDraft(next);
          const power = Number(next);
          if (Number.isInteger(power) && power >= 1 && power <= max) onChange(power);
        }}
        onBlur={(event) => {
          // Text the browser cannot read as a number also gives an empty value.
          if (event.currentTarget.validity.badInput) return setDraft(saved);
          // Only passing through the field is not an edit.
          if (!draft.trim()) {
            if (value !== undefined) onChange(null);
            return;
          }
          const valid = Math.min(max, Math.max(1, Math.round(Number(draft))));
          setDraft(String(valid));
          if (valid !== value) onChange(valid);
        }}
      />
    </label>
  );
}
