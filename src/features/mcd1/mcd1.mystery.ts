/**
 * Mystery Armor rolls two of the effects, and sometimes a drawback.
 * https://minecraft.wiki/w/Dungeons:Mystery_Armor
 */
export const MCD1_MYSTERY_ARMOR = "mystery-armor";
export const MCD1_ROLL_LABELS = ["Effect 1", "Effect 2", "Drawback"] as const;
export const MCD1_DRAWBACK = 2;

export type Mcd1Roll = {
  /** Permanent number, used in shared links. */
  id: number;
  slug: string;
  /** Worded like the same line on other armor, which the survival numbers read. */
  text: string;
  drawback?: boolean;
};
export const MCD1_ROLLS: readonly Mcd1Roll[] = [
  { id: 1, slug: "arrows", text: "+10 arrows per bundle" },
  { id: 2, slug: "potions-heal-allies", text: "Health potions heal nearby allies" },
  { id: 3, slug: "damage-reduction", text: "35% damage reduction" },
  { id: 4, slug: "melee-speed", text: "+25% melee attack speed" },
  { id: 5, slug: "artifact-damage", text: "+50% artifact damage" },
  { id: 6, slug: "souls-gathered", text: "+50% souls gathered" },
  { id: 7, slug: "freezing-resistance", text: "+50% freezing resistance" },
  { id: 8, slug: "life-steal-aura", text: "6% life steal aura" },
  { id: 9, slug: "potion-cooldown", text: "-40% potion cooldown" },
  { id: 10, slug: "melee-damage", text: "+30% melee damage" },
  { id: 11, slug: "weapon-damage-aura", text: "+20% weapon damage boost aura" },
  { id: 12, slug: "faster-roll", text: "50% faster roll" },
  { id: 13, slug: "healing-boost", text: "25% healing boost" },
  { id: 14, slug: "move-speed-aura", text: "+15% move speed aura" },
  { id: 15, slug: "pet-bat", text: "Gives player a pet bat" },
  { id: 16, slug: "negate-hits", text: "30% chance to negate hits" },
  { id: 17, slug: "artifact-cooldown", text: "-40% artifact cooldown" },
  { id: 18, slug: "roll-invulnerability", text: "Brief invulnerability when rolling" },
  { id: 19, slug: "ranged-damage", text: "+30% ranged damage" },
  { id: 20, slug: "roll-ghost-form", text: "Briefly gain Ghost Form when rolling" },
  { id: 21, slug: "roll-ink-cloud", text: "Release an ink cloud when rolling" },
  { id: 22, slug: "roll-poison-trap", text: "Traps and poisons nearby mobs when rolling" },
  { id: 23, slug: "emerald-invulnerability", text: "Invulnerability on emerald collection" },
  { id: 24, slug: "environmental-resistance", text: "Environmental damage resistance" },
  { id: 25, slug: "environmental-reduction", text: "75% environmental damage reduction" },
  { id: 26, slug: "potion-resets-artifacts", text: "Reset artifact cooldown on potion use" },
  { id: 27, slug: "summon-bee", text: "30% chance to summon a bee when hit (max 3)" },
  { id: 28, slug: "roll-teleport", text: "Roll to teleport" },
  { id: 29, slug: "positive-effects", text: "+30% positive status effect duration" },
  { id: 30, slug: "negative-effects", text: "-30% negative effect status duration" },
  { id: 31, slug: "mob-target", text: "Mobs target you more", drawback: true },
  { id: 32, slug: "slower", text: "-10% movement speed", drawback: true },
  { id: 33, slug: "roll-cooldown", text: "100% longer roll cooldown", drawback: true },
];
const bySlug = new Map(MCD1_ROLLS.map((roll) => [roll.slug, roll]));
export const mcd1Roll = (slug?: string | null) => (slug ? bySlug.get(slug) : undefined);
export const mcd1RollFits = (roll: Mcd1Roll, position: number) =>
  !!roll.drawback === (position === MCD1_DRAWBACK);

/** Green for what helps, red for what does not: the class of a line and its tone in the image. */
export const mcd1RollTone = (roll: Mcd1Roll) => (roll.drawback ? "drawback" : "bonus");

type Rolls = (string | null)[];
/** Without what is unknown, in the wrong place or there twice; undefined when nothing is left. */
export function cleanMcd1Rolls(rolls?: Rolls): Rolls | undefined {
  const clean = rolls?.map((slug, index) => {
    const found = mcd1Roll(slug);
    return found && mcd1RollFits(found, index) && rolls.indexOf(slug) === index
      ? found.slug
      : null;
  });
  return clean?.some(Boolean) ? clean : undefined;
}
