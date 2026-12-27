import { createFileRoute } from "@tanstack/react-router";
import { MCD1_COMMUNITY } from "../features/mcd1/Mcd1Community";
import { CommunityPostPage } from "../features/community/CommunityPostPage";
import { MCD1_SOCIAL_IMAGE, pageMetadata } from "../features/seo/metadata";
export const Route = createFileRoute("/mcd1/community/new")({
  head: () =>
    pageMetadata({
      title: "Post a Dungeons 1 Community Build | MDDEX",
      description: "Share your local loadout with the MDDEX community.",
      path: "/mcd1/community/new",
      noindex: true,
      image: MCD1_SOCIAL_IMAGE,
    }),
  component: () => <CommunityPostPage community={MCD1_COMMUNITY} />,
});
