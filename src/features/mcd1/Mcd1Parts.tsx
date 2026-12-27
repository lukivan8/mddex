import { Tooltip } from "@heroui/react";
import { Package, Sparkles, X } from "lucide-react";
import { summaryNumberParts } from "../builds/build.summary.numbers";
import {
  mcd1Enchantment,
  mcd1Numeral,
  mcd1PositionTarget,
  mcd1TierEffect,
  type Mcd1Build,
  type Mcd1GearSlot,
  type Mcd1Item,
  type Mcd1Target,
} from "./mcd1.build";
import { builtInMcd1, MCD1_SLOT_LABELS } from "./mcd1.catalog";
import { mcd1PropertyText } from "./mcd1.power";

export const SLOT_LABELS = MCD1_SLOT_LABELS;
export const sameTarget = (a: Mcd1Target, b: Mcd1Target) =>
  JSON.stringify(a) === JSON.stringify(b);

export const Art = ({ item }: { item?: { image: string | null } }) =>
  item?.image ? (
    <img src={item.image} alt="" loading="lazy" decoding="async" />
  ) : (
    <Package size={22} strokeWidth={1.3} aria-hidden="true" />
  );

export const Numbers = ({ text }: { text: string }) =>
  summaryNumberParts(text).map((part, index) =>
    index % 2 ? (
      <strong className="summary-number" key={index}>
        {part}
      </strong>
    ) : (
      part
    ),
  );

/**
 * What a weapon type does by itself and no enchantment icon shows. The wiki's other
 * lines for weapon types describe how they feel ("Stylish combo", "Fast thrusts").
 */
const TRAITS = new Set([
  "Explodes on impact",
  "Freezes on impact",
  "Bubble damage",
  "Poison trail",
  "Charged arrows pull in enemies",
  "Pets attack targeted mobs",
]);
export const weaponTraits = (item: Mcd1Item) =>
  item.properties.flatMap(({ text }) => (TRAITS.has(text) ? [text] : []));

export function Properties({
  item,
  power,
  traits = true,
  all = false,
  className = "",
}: {
  item: Mcd1Item;
  power?: number;
  /** Off where the traits already stand beside the weapon type. */
  traits?: boolean;
  /** Every line the wiki has, for the catalog. */
  all?: boolean;
  className?: string;
}) {
  // On weapons most lines describe how a swing feels or repeat the built-in enchantment.
  const weapon = item.slot === "melee" || item.slot === "ranged";
  const shown = item.properties.filter(
    ({ kind, text }) =>
      all || !weapon || (traits && TRAITS.has(text)) || kind === "soul" || (kind === "unique" && !item.builtIn.length),
  );
  // "X second duration" without a known number leaves one word that says nothing.
  const lines = shown
    .map(({ kind, text }) => ({ kind, text: mcd1PropertyText(item, text, power) }))
    .filter(({ text }) => text !== "Duration" && text !== "Speed");
  if (!lines.length) return null;
  return (
    <ul className={`mcd1-properties ${className}`}>
      {lines.map(({ kind, text }, index) => (
        <li key={index} className={kind}>
          {text}
        </li>
      ))}
    </ul>
  );
}

/** The game draws these as bars; the wiki measures them out of 14. */
const STAT_MAX = 14;
export function Stats({ item }: { item: Mcd1Item }) {
  if (!item.stats) return null;
  return (
    <span className="mcd1-stats">
      {["Power", "Speed", item.slot === "ranged" ? "Ammo" : "Area"].map(
        (label, index) => (
          <span className="mcd1-stat" key={label} title={`${label} ${item.stats![index]}`}>
            <span>{label}</span>
            <span
              className="mcd1-stat-bar"
              role="img"
              aria-label={`${item.stats![index]} of ${STAT_MAX}`}
            >
              <span style={{ width: `${(item.stats![index]! / STAT_MAX) * 100}%` }} />
            </span>
          </span>
        ),
      )}
    </span>
  );
}

export const builtInEnchantments = (item?: Mcd1Item) => (item ? builtInMcd1(item) : []);

/** The three enchantments and the gilded one, on a card and above the picker. */
export function EnchantmentSlots({
  build,
  slot,
  target,
  onTarget,
  prefix,
  onRemove,
}: {
  build: Mcd1Build;
  slot: Mcd1GearSlot;
  target?: Mcd1Target;
  onTarget: (target: Mcd1Target) => void;
  prefix: string;
  /** Shows a cross on hover; touch screens keep "Clear selected slot" in the picker. */
  onRemove?: (position: 0 | 1 | 2 | "gilded") => void;
}) {
  const gear = build.gear[slot];
  return ([0, 1, 2, "gilded"] as const).map((position) => {
    const gilded = position === "gilded";
    const chosen = (gilded ? gear?.gilded : gear?.enchantments[position]) ?? null;
    const found = mcd1Enchantment(slot, chosen?.slug);
    const next = mcd1PositionTarget(slot, position);
    const active = !!target && sameTarget(target, next);
    const label = `${gilded ? "gilded enchantment" : `enchantment ${position + 1}`}: ${
      found && chosen ? `${found.name} ${mcd1Numeral(chosen.tier)}` : "empty"
    }`;
    const button = (
      <Tooltip delay={150} key={position}>
        <Tooltip.Trigger<"button">
          render={(props) => (
            <button
              {...props}
              type="button"
              className={`modifier-button enchantment ${gilded ? "gilded-slot" : ""} ${active ? "active" : ""}`}
              aria-label={`${prefix} ${label}`}
              aria-pressed={active}
              onClick={() => onTarget(gear ? next : { kind: "gear", slot })}
            >
              <span className="modifier-art">
                {found?.image ? <Art item={found} /> : <Sparkles size={15} />}
              </span>
              {chosen && (
                <span className="modifier-tier" aria-hidden="true">
                  {mcd1Numeral(chosen.tier)}
                </span>
              )}
            </button>
          )}
        />
        <Tooltip.Content>
          {!gear ? (
            "Choose equipment first"
          ) : found && chosen ? (
            <>
              {found.name} · Tier {mcd1Numeral(chosen.tier)}
              {gilded && " · Gilded"}
              <br />
              {mcd1TierEffect(found, chosen.tier)}
            </>
          ) : gilded ? (
            "Empty gilded enchantment"
          ) : (
            "Empty enchantment"
          )}
        </Tooltip.Content>
      </Tooltip>
    );
    if (!onRemove) return button;
    return (
      <span className="mcd1-slot" key={position}>
        {button}
        {found && (
          <button
            type="button"
            className="mcd1-slot-clear"
            aria-label={`Remove ${prefix} ${label}`}
            onClick={() => onRemove(position)}
          >
            <X size={13} />
          </button>
        )}
      </span>
    );
  });
}

export function FilterCheckbox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}
