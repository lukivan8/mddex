import { createFileRoute } from "@tanstack/react-router";
import { MCD1_ICON } from "../components/game";
import { Mcd1BuildPage } from "../features/mcd1/Mcd1BuildPage";
import { MCD1_SOCIAL_IMAGE, pageMetadata } from "../features/seo/metadata";
export const Route = createFileRoute("/mcd1/build")({
  validateSearch: (search: Record<string, unknown>): { b?: string } =>
    typeof search.b === "string" && search.b ? { b: search.b } : {},
  loaderDeps: ({ search }) => ({ b: search.b }),
  // Loaded on demand: other pages should not carry the MCD1 catalog.
  loader: async ({ deps: { b } }) =>
    b
      ? (await import("../features/mcd1/mcd1.link")).describeMcd1Link(b)
      : undefined,
  head: ({ match, loaderData }) => {
    const { meta, links } = pageMetadata({
      title: loaderData
        ? `${loaderData.title} | MDDEX`
        : "Minecraft Dungeons 1 Build Maker | MDDEX",
      description:
        loaderData?.description ||
        "Create and share builds for the first Minecraft Dungeons: weapons, armor, artifacts and enchantments.",
      path: `/mcd1/build${match.search.b ? `?b=${encodeURIComponent(match.search.b)}` : ""}`,
      // Everyone's own builds are for sharing, not for search results.
      noindex: !!match.search.b,
      image: MCD1_SOCIAL_IMAGE,
    });
    return { meta, links: [...links, { rel: "icon", type: "image/svg+xml", href: MCD1_ICON }] };
  },
  component: Mcd1BuildPage,
});
