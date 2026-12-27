import { createFileRoute } from "@tanstack/react-router";
import { MCD1_COMMUNITY } from "../features/mcd1/Mcd1Community";
import { CommunityBuildPage } from "../features/community/CommunityBuildPage";
import { MCD1_SOCIAL_IMAGE, pageMetadata } from "../features/seo/metadata";
export const Route = createFileRoute("/mcd1/community/$buildId")({
  head: ({ params }) =>
    pageMetadata({
      title: "Dungeons 1 Community Build | MDDEX",
      description:
        "Explore this community build’s equipment, effects, enchantments, and creator notes.",
      path: `/mcd1/community/${params.buildId}`,
      noindex: true,
      image: MCD1_SOCIAL_IMAGE,
    }),
  component: CommunityBuildRoute,
});
function CommunityBuildRoute() {
  return <CommunityBuildPage community={MCD1_COMMUNITY} buildId={Route.useParams().buildId} />;
}
