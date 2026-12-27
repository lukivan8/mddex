import type { CatalogItem } from "../catalog/catalog.types";
import { CATALOG_DETAIL_CATEGORIES } from "../catalog/catalog.helpers";
import { normalizeDetailItem } from "../catalog-details/catalog-detail.loader";
import { itemPath } from "../catalog-details/catalog-detail.model";
import { mcd1EnchantmentEntries } from "../mcd1/mcd1.catalog";
import { mcd1Items } from "../mcd1/mcd1.build";
import { SITE_URL } from "./metadata";

const mainPaths = [
  "/build",
  "/collection",
  "/mcd1/build",
  "/mcd1/catalog",
  "/mobs",
  "/resources",
  "/resources/quests",
  "/resources/planner",
  "/resources/item-tracker",
  "/resources/item-tracker-cards",
  "/resources/item-tracker-list",
  "/resources/item-tracker-rarities",
  "/resources/soul-storm",
  "/resources/melee-weapons",
  "/resources/soul-storm-routes",
];

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function catalogSitemap(items: CatalogItem[]) {
  const paths = new Set(mainPaths);
  for (const item of items) {
    if (
      CATALOG_DETAIL_CATEGORIES.some((category) => category === item.category)
    )
      paths.add(itemPath(normalizeDetailItem(item)));
  }
  for (const { slug } of mcd1Items) paths.add(`/mcd1/catalog/${slug}`);
  for (const { key } of mcd1EnchantmentEntries) paths.add(`/mcd1/catalog/${key}`);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...[...paths]
      .sort()
      .map(
        (path) => `  <url><loc>${escapeXml(`${SITE_URL}${path}`)}</loc></url>`,
      ),
    "</urlset>",
  ].join("\n");
}
