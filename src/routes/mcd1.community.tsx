import communityCss from "../features/community/community.css?url";
import { createFileRoute } from "@tanstack/react-router";
import { CommunityLayout } from "../features/community/CommunityPage";
import { MCD1_SOCIAL_IMAGE, pageMetadata } from "../features/seo/metadata";
export const Route = createFileRoute("/mcd1/community")({
  head: () => {
    const metadata = pageMetadata({
      title: "Minecraft Dungeons 1 Community Builds | MDDEX",
      description:
        "Discover community builds for the first Minecraft Dungeons, with gear, enchantments and creator guides. Share a build of your own.",
      path: "/mcd1/community",
      image: MCD1_SOCIAL_IMAGE,
    });
    return {
      ...metadata,
      links: [...metadata.links, { rel: "stylesheet", href: communityCss }],
    };
  },
  component: CommunityLayout,
});
