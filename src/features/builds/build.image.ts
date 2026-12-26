import { loadImage } from "../../lib/load-image";
import type { CatalogItem } from "../catalog/catalog.types";
import { slotRules } from "./build.compatibility";
import { selectedTier } from "./build.tiers";
import {
  enchantmentTierAt,
  supportsItemPower,
  type Build,
  type BuildSlot,
} from "./build.types";
import { uniqueEffect } from "./build.unique";

export type ImageModifier = {
  name: string;
  tier?: string;
  image?: string | null;
  tone: "enchantment" | "effect" | "special";
};
export type ImageCard = {
  label: string;
  name: string;
  power?: number;
  image?: string | null;
  modifiers: ImageModifier[];
};
export type ImageSection = {
  label: string;
  columns: number;
  cards: ImageCard[];
};

const SECTIONS: { label: string; columns: number; slots: BuildSlot[] }[] = [
  { label: "Weapons", columns: 2, slots: ["melee", "ranged"] },
  { label: "Armor", columns: 2, slots: ["head", "torso", "legs", "feet"] },
  {
    label: "Artifacts",
    columns: 3,
    slots: ["artifact1", "artifact2", "artifact3"],
  },
  {
    label: "Talismans",
    columns: 3,
    slots: ["talisman1", "talisman2", "talisman3"],
  },
];

/** Everything the image shows. Empty slots and sections are left out. */
export function buildImageSections(
  build: Build,
  catalog: ReadonlyMap<string, CatalogItem>,
): ImageSection[] {
  return SECTIONS.map(({ label, columns, slots }) => ({
    label,
    columns,
    cards: slots.flatMap((slot): ImageCard[] => {
      const gear = build.slots[slot];
      if (!gear) return [];
      const item = catalog.get(gear.itemSlug);
      const fixed = uniqueEffect(item);
      const modifiers: ImageModifier[] = [];
      gear.enchantments.forEach((slug, index) => {
        if (!slug) return;
        const entry = catalog.get(slug);
        modifiers.push({
          name: entry?.variation ?? "Unavailable enchantment",
          tier:
            entry && selectedTier(entry, enchantmentTierAt(gear, index))?.tier,
          image: entry?.image,
          tone: index === 1 ? "special" : "enchantment",
        });
      });
      gear.effects.forEach((slug, index) => {
        if (!slug) return;
        const entry = catalog.get(slug);
        const innate = index === 0 && fixed?.slug === slug;
        modifiers.push({
          name: entry?.variation ?? "Unavailable effect",
          tier:
            entry && !innate
              ? selectedTier(entry, gear.effectTiers?.[index], item?.category)
                  ?.tier
              : undefined,
          image: entry?.image,
          tone: innate ? "special" : "effect",
        });
      });
      const level =
        item?.category === "talisman"
          ? selectedTier(item, gear.itemTier, item.category)?.tier
          : undefined;
      return [
        {
          label: slotRules[slot].label,
          name: `${item?.variation ?? "Unavailable item"}${level ? `\u00a0${level}` : ""}`,
          power:
            supportsItemPower(slot) && (gear.power ?? 1) > 1
              ? gear.power
              : undefined,
          image: item?.image,
          modifiers,
        },
      ];
    }),
  })).filter((section) => section.cards.length > 0);
}

/** Break text into at most `maxLines` lines, ending with … when it is cut. */
export function wrapText(
  value: string,
  width: number,
  maxLines: number,
  measure: (text: string) => number,
): string[] {
  const lines: string[] = [];
  let line = "";
  const words = value.trim().split(/ +/);
  for (const [index, word] of words.entries()) {
    const next = line ? `${line} ${word}` : word;
    if (!line || measure(next) <= width) {
      line = next;
      continue;
    }
    if (lines.length === maxLines - 1) {
      line = [line, ...words.slice(index)].join(" ");
      break;
    }
    lines.push(line);
    line = word;
  }
  lines.push(line);
  return lines.map((text) => {
    if (measure(text) <= width) return text;
    const characters = [...text];
    while (characters.length && measure(`${characters.join("")}…`) > width)
      characters.pop();
    return `${characters.join("").trimEnd()}…`;
  });
}

const WIDTH = 1080;
const MARGIN = 48;
const GAP = 16;
const PAD = 18;
const COLORS = {
  background: "#090f11",
  surface: "#10191c",
  border: "#2a373d",
  text: "#e5edef",
  muted: "#95a4aa",
  accent: "#70cde8",
  special: "#f5b544",
};

/** Draw the loadout at a fixed width, so it looks the same from any device. */
export async function createBuildImage({
  title,
  subtitle,
  sections,
  link,
}: {
  title: string;
  subtitle?: string;
  sections: ImageSection[];
  link: string;
}): Promise<Blob> {
  const urls = new Set(
    sections.flatMap((section) =>
      section.cards.flatMap((card) => [
        card.image,
        ...card.modifiers.map((modifier) => modifier.image),
      ]),
    ),
  );
  const images = new Map<string, HTMLImageElement>();
  await Promise.all([
    ...[...urls].map(async (url) => {
      const image = await loadImage(url);
      if (url && image) images.set(url, image);
    }),
    // A missing web font falls back to the system monospace font.
    ...["400", "600"].map((weight) =>
      document.fonts.load(`${weight} 24px "IBM Plex Mono"`).catch(() => []),
    ),
  ]);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image rendering unavailable");
  const font = (size: number, weight = "400") => {
    ctx.font = `${weight} ${size}px "IBM Plex Mono", monospace`;
  };
  const wrap = (
    value: string,
    width: number,
    lines: number,
    size: number,
    weight?: string,
  ) => {
    font(size, weight);
    return wrapText(value, width, lines, (text) => ctx.measureText(text).width);
  };
  const text = (
    value: string,
    x: number,
    y: number,
    size: number,
    color = COLORS.text,
    weight?: string,
  ) => {
    font(size, weight);
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  };
  const art = (
    url: string | null | undefined,
    x: number,
    y: number,
    size: number,
  ) => {
    const image = url ? images.get(url) : undefined;
    if (!image) {
      ctx.strokeStyle = COLORS.border;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 3, y + 3, size - 6, size - 6);
      return;
    }
    const scale = size / Math.max(image.naturalWidth, image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    // Keep enlarged pixel art crisp, but smooth it when it is reduced.
    ctx.imageSmoothingEnabled = scale < 1;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      image,
      x + (size - width) / 2,
      y + (size - height) / 2,
      width,
      height,
    );
  };

  // Measure every card first: the canvas is only as tall as the build needs.
  const layoutCard = (card: ImageCard, width: number, compact: boolean) => {
    const inner = width - PAD * 2;
    const artSize = compact ? 72 : 96;
    const nameSize = compact ? 22 : 27;
    const nameLine = nameSize + 6;
    const modifierSize = compact ? 20 : 23;
    const modifierLine = modifierSize + 5;
    const icon = compact ? 28 : 32;
    const name = wrap(
      card.name,
      inner - artSize - 14,
      compact ? 3 : 2,
      nameSize,
      "600",
    );
    const nameHeight = 26 + name.length * nameLine;
    const headHeight = Math.max(artSize, nameHeight);
    const modifiers = card.modifiers.map((modifier) => {
      const lines = wrap(
        modifier.name,
        inner - icon - 12 - (modifier.tier ? modifierSize * 2.2 : 0),
        2,
        modifierSize,
      );
      return {
        ...modifier,
        lines,
        height: Math.max(icon, lines.length * modifierLine) + 8,
      };
    });
    const height =
      PAD * 2 +
      headHeight +
      (modifiers.length
        ? 12 + modifiers.reduce((sum, entry) => sum + entry.height, 0)
        : 0);
    const draw = (x: number, y: number, rowHeight: number) => {
      ctx.fillStyle = COLORS.surface;
      ctx.fillRect(x, y, width, rowHeight);
      ctx.strokeStyle = COLORS.border;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, width - 2, rowHeight - 2);
      art(card.image, x + PAD, y + PAD, artSize);
      const textX = x + PAD + artSize + 14;
      const textY = y + PAD + (headHeight - nameHeight) / 2;
      text(card.label.toUpperCase(), textX, textY + 16, 16, COLORS.muted);
      name.forEach((line, index) =>
        text(
          line,
          textX,
          textY + 20 + (index + 1) * nameLine,
          nameSize,
          COLORS.text,
          "600",
        ),
      );
      if (card.power) {
        const label = String(card.power);
        font(20, "600");
        const badge = ctx.measureText(label).width + 12;
        const badgeX = x + PAD + artSize - badge;
        ctx.fillStyle = COLORS.background;
        ctx.fillRect(badgeX, y + PAD + artSize - 26, badge, 26);
        text(
          label,
          badgeX + 6,
          y + PAD + artSize - 6,
          20,
          COLORS.accent,
          "600",
        );
      }
      let rowY = y + PAD + headHeight + 12;
      for (const modifier of modifiers) {
        const color =
          modifier.tone === "special"
            ? COLORS.special
            : modifier.tone === "enchantment"
              ? COLORS.accent
              : COLORS.text;
        const content = modifier.height - 8;
        art(modifier.image, x + PAD, rowY + (content - icon) / 2, icon);
        const top = rowY + (content - modifier.lines.length * modifierLine) / 2;
        modifier.lines.forEach((line, index) =>
          text(
            line,
            x + PAD + icon + 12,
            top + (index + 1) * modifierLine - 7,
            modifierSize,
            color,
          ),
        );
        if (modifier.tier) {
          ctx.textAlign = "right";
          text(
            modifier.tier,
            x + width - PAD,
            top + modifierLine - 7,
            modifierSize,
            COLORS.muted,
            "600",
          );
          ctx.textAlign = "left";
        }
        rowY += modifier.height;
      }
    };
    return { height, draw };
  };

  const contentWidth = WIDTH - MARGIN * 2;
  const titleLines = wrap(title, contentWidth, 2, 48, "600");
  const headerHeight = 84 + titleLines.length * 56 + (subtitle ? 36 : 0);
  let height = headerHeight;
  const blocks = sections.map((section) => {
    const cardWidth =
      (contentWidth - GAP * (section.columns - 1)) / section.columns;
    const cards = section.cards.map((card) =>
      layoutCard(card, cardWidth, section.columns > 2),
    );
    const rows = Array.from(
      { length: Math.ceil(cards.length / section.columns) },
      (_, row) => {
        const entries = cards.slice(
          row * section.columns,
          (row + 1) * section.columns,
        );
        return {
          entries,
          height: Math.max(...entries.map((entry) => entry.height)),
        };
      },
    );
    const top = height;
    height += 44 + rows.reduce((sum, row) => sum + row.height + GAP, 0) + 8;
    return { label: section.label, cardWidth, rows, top };
  });
  canvas.width = WIDTH;
  canvas.height = Math.ceil(height + 76);

  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = COLORS.accent;
  ctx.fillRect(0, 0, canvas.width, 8);
  text("MINECRAFT DUNGEONS 2 BUILD", MARGIN, 60, 20, COLORS.muted);
  titleLines.forEach((line, index) =>
    text(line, MARGIN, 116 + index * 56, 48, COLORS.text, "600"),
  );
  if (subtitle)
    text(
      wrap(subtitle, contentWidth, 1, 24)[0],
      MARGIN,
      headerHeight - 18,
      24,
      COLORS.accent,
    );
  for (const block of blocks) {
    text(block.label.toUpperCase(), MARGIN, block.top + 28, 20, COLORS.muted);
    let y = block.top + 44;
    for (const row of block.rows) {
      row.entries.forEach((entry, index) =>
        entry.draw(MARGIN + index * (block.cardWidth + GAP), y, row.height),
      );
      y += row.height + GAP;
    }
  }
  const footer = canvas.height - 40;
  text("MDDEX", MARGIN, footer, 24, COLORS.accent, "600");
  ctx.textAlign = "right";
  text(link, WIDTH - MARGIN, footer, 22, COLORS.text);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("Image export failed")),
      "image/png",
    ),
  );
}
