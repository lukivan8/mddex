import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { MCD1_ICON } from "../components/game";
import { Mcd1CatalogPage } from "../features/mcd1/Mcd1CatalogPage";
import { MCD1_SOCIAL_IMAGE, pageMetadata } from "../features/seo/metadata";
const searchSchema = z.object({
  category: z
    .enum(["melee_weapon", "ranged_weapon", "armor", "artifact", "enchantment"])
    .optional()
    .catch(undefined),
  q: z.coerce.string().max(100).optional().catch(undefined),
  unique: z.boolean().optional().catch(undefined),
  soul: z.boolean().optional().catch(undefined),
});
export const Route = createFileRoute("/mcd1/catalog")({
  validateSearch: (search) => searchSchema.parse(search),
  head: () => {
    const { meta, links } = pageMetadata({
      title: "Minecraft Dungeons 1 Item Catalog | MDDEX",
      description:
        "Every weapon, armor, artifact and enchantment of the first Minecraft Dungeons, with stats, effects and where to find them.",
      path: "/mcd1/catalog",
      image: MCD1_SOCIAL_IMAGE,
    });
    return { meta, links: [...links, { rel: "icon", type: "image/svg+xml", href: MCD1_ICON }] };
  },
  component: Mcd1CatalogPage,
});
