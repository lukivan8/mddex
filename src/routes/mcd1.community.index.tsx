import { createFileRoute } from "@tanstack/react-router";
import { MCD1_COMMUNITY } from "../features/mcd1/Mcd1Community";
import { CommunityGallery } from "../features/community/CommunityPage";
export const Route = createFileRoute("/mcd1/community/")({
  component: () => <CommunityGallery community={MCD1_COMMUNITY} />,
});
