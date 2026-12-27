import type { ComponentType, ReactNode } from "react";
import type { z } from "zod";
import type { CommunityBuild, Description } from "./community.schema";

/** What the shared pages know about a build of either game. */
export type AnyBuild = {
  id: string;
  name: string;
  updatedAt: string;
  variants?: { id: string; name: string }[];
};
export type CommunityPost<B> = Omit<CommunityBuild, "build"> & { build: B };
export type CommunityDraft<B> = {
  build: B;
  name: string;
  tags: string[];
  description: Description;
  displayName: string;
  discord: string;
  email?: string;
};
/** The visitor's own builds, saved in this browser. */
export type LocalBuilds<B> = {
  /** Newest first. */
  list: B[];
  activeId?: string;
  get: (id: string) => B | undefined;
  /** Saves an empty build and makes it the active one. */
  create: (name: string) => Promise<B>;
};
export const COMMUNITY_PAGES = {
  1: {
    gallery: "/mcd1/community",
    post: "/mcd1/community/new",
    build: "/mcd1/community/$buildId",
    edit: "/mcd1/community/$buildId/edit",
    builder: "/mcd1/build",
  },
  2: {
    gallery: "/community",
    post: "/community/new",
    build: "/community/$buildId",
    edit: "/community/$buildId/edit",
    builder: "/build",
  },
} as const;

/**
 * Everything the community pages need to know about a game. The pages are the same
 * for both; Dungeons 2 is community.mcd2.tsx, Dungeons 1 is mcd1/Mcd1Community.tsx.
 */
export type CommunityGame<B extends AnyBuild, C> = {
  pages: (typeof COMMUNITY_PAGES)[1 | 2];
  /** Added to addresses that read builds. */
  query: "" | "?game=1";
  /** Unfinished posts, kept apart so the games cannot mix. */
  draftKey: string;
  publishKey: string;
  schemas: {
    draft: z.ZodType<CommunityDraft<B>>;
    post: z.ZodType<CommunityDraft<B>>;
    stored: z.ZodType<CommunityPost<B>>;
    list: z.ZodType<{ builds: CommunityPost<B>[]; hasMore: boolean }>;
  };
  useCatalog: () => C;
  selectVariant: (build: B, id?: string) => B;
  /** One row of item pictures. */
  Preview: ComponentType<{ build: B; catalog: C }>;
  /** The read-only board on a build's page. */
  Equipment: ComponentType<{ build: B; catalog: C }>;
  Summary: ComponentType<{ build: B; catalog: C }>;
  LocalBuilds: ComponentType<{
    fallback: (error: string) => ReactNode;
    children: (local: LocalBuilds<B>) => ReactNode;
  }>;
  /** Saves a copy of a post in this browser and opens it. */
  saveCopy: (build: B, name: string) => Promise<void>;
};
