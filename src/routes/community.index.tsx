import { createFileRoute } from "@tanstack/react-router";
import { MCD2_COMMUNITY } from "../features/community/community.mcd2";
import { CommunityGallery } from "../features/community/CommunityPage";
export const Route = createFileRoute("/community/")({
  component: () => <CommunityGallery community={MCD2_COMMUNITY} />,
});
