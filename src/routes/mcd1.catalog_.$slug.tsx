import { createFileRoute, notFound } from "@tanstack/react-router";
import { z } from "zod";
import { MCD1_ICON } from "../components/game";
import { Mcd1EntryPage } from "../features/mcd1/Mcd1EntryPage";
import { MCD1_SOCIAL_IMAGE, pageMetadata, SITE_URL } from "../features/seo/metadata";
const searchSchema = z.object({
  power: z.coerce.number().int().min(1).max(263).optional().catch(undefined),
});
export const Route = createFileRoute("/mcd1/catalog_/$slug")({
  staleTime: Infinity,
  validateSearch: (search) => searchSchema.parse(search),
  // Loaded on demand: other pages should not carry the MCD1 catalog.
  loader: async ({ params: { slug } }) => {
    const entry = (await import("../features/mcd1/mcd1.details")).mcd1Entry(slug);
    if (!entry) throw notFound();
    return entry;
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { key, title, description } = loaderData;
    const path = `/mcd1/catalog/${key}`;
    const { meta, links } = pageMetadata({
      title: `${title} | MDDEX`,
      description,
      path,
      image: MCD1_SOCIAL_IMAGE,
    });
    return {
      meta,
      links: [...links, { rel: "icon", type: "image/svg+xml", href: MCD1_ICON }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              ["Minecraft Dungeons 1", "/mcd1/build"],
              ["Catalog", "/mcd1/catalog"],
              [title.split(" · ")[0], path],
            ].map(([name, item], index) => ({
              "@type": "ListItem",
              position: index + 1,
              name,
              item: `${SITE_URL}${item}`,
            })),
          }).replace(/</g, "\\u003c"),
        },
      ],
    };
  },
  component: Mcd1EntryPage,
});
