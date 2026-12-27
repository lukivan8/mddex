import { createFileRoute } from "@tanstack/react-router";
import { MCD1_COMMUNITY } from "../features/mcd1/Mcd1Community";
import { CommunityEditPage } from "../features/community/CommunityPostPage";
import { MCD1_SOCIAL_IMAGE, pageMetadata } from "../features/seo/metadata";
export const Route = createFileRoute("/mcd1/community/$buildId_/edit")({
  head: ({ params }) =>
    pageMetadata({
      title: "Edit Dungeons 1 Community Build | MDDEX",
      description: "Confirm your email to edit your community build.",
      path: `/mcd1/community/${params.buildId}/edit`,
      noindex: true,
      image: MCD1_SOCIAL_IMAGE,
    }),
  component: CommunityEditRoute,
});
function CommunityEditRoute() {
  return <CommunityEditPage community={MCD1_COMMUNITY} buildId={Route.useParams().buildId} />;
}
