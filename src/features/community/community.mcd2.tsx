import { useLiveQuery } from "@tanstack/react-db";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { randomId } from "../../lib/random-id";
import { getBuildCollections, type BuildCollections } from "../builds/build.db";
import { createBuild, setWorkspace } from "../builds/build.service";
import type { Build } from "../builds/build.types";
import { uniqueEffectCatalog, withUniqueEffects } from "../builds/build.unique";
import { selectBuildVariant } from "../builds/build.variants";
import { BuildSummary } from "../builds/components/BuildSummary";
import { loadSessionCatalog } from "../catalog/catalog.session";
import type { CatalogItem } from "../catalog/catalog.types";
import { CommunityEquipment, EquipmentPreview } from "./CommunityEquipment";
import {
  COMMUNITY_PAGES,
  type CommunityGame,
  type LocalBuilds,
} from "./community.game";
import { communitySchemas } from "./community.schema";

type Catalog = ReadonlyMap<string, CatalogItem>;
type LocalProps = {
  fallback: (error: string) => ReactNode;
  children: (local: LocalBuilds<Build>) => ReactNode;
};

function useCatalog(): Catalog {
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  useEffect(() => {
    let active = true;
    void loadSessionCatalog()
      .then((items) => {
        if (active) setCatalog(items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return useMemo(() => uniqueEffectCatalog(catalog), [catalog]);
}

async function openCollections() {
  const db = getBuildCollections();
  await Promise.all([db.builds.preload(), db.preferences.preload()]);
  return db;
}

function LocalBuildsLoader({ fallback, children }: LocalProps) {
  const [db, setDb] = useState<BuildCollections>();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void openCollections().then(
      (ready) => {
        if (active) setDb(ready);
      },
      (cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load your local builds",
          );
      },
    );
    return () => {
      active = false;
    };
  }, []);
  return db ? (
    <LoadedBuilds db={db}>{children}</LoadedBuilds>
  ) : (
    fallback(error)
  );
}

function LoadedBuilds({
  db,
  children,
}: Pick<LocalProps, "children"> & { db: BuildCollections }) {
  const { data } = useLiveQuery((query) => query.from({ build: db.builds }));
  const list = useMemo(
    () => [...data].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [data],
  );
  return children({
    list,
    activeId:
      db.preferences.get("workspace")?.activeId ??
      [...db.builds.values()][0]?.id,
    get: (id) => db.builds.get(id),
    create: async (name) => {
      const { build, transaction } = createBuild(db, name);
      await transaction.isPersisted.promise;
      await setWorkspace(db, { activeId: build.id }).isPersisted.promise;
      return build;
    },
  });
}

export const MCD2_COMMUNITY: CommunityGame<Build, Catalog> = {
  pages: COMMUNITY_PAGES[2],
  query: "",
  draftKey: "mddex.community-draft.v1",
  publishKey: "mddex.community-publish.v1",
  schemas: communitySchemas[2],
  useCatalog,
  selectVariant: selectBuildVariant,
  Preview: EquipmentPreview,
  Equipment: CommunityEquipment,
  Summary: ({ build, catalog }) => (
    <BuildSummary build={withUniqueEffects(build, catalog)} catalog={catalog} />
  ),
  LocalBuilds: LocalBuildsLoader,
  saveCopy: async (build, name) => {
    const db = await openCollections();
    const now = new Date().toISOString();
    const copy = {
      ...structuredClone(build),
      id: randomId(),
      name,
      createdAt: now,
      updatedAt: now,
    };
    await db.builds.insert(copy).isPersisted.promise;
    await setWorkspace(db, { activeId: copy.id }).isPersisted.promise;
  },
};
