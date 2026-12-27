import { trackEvent } from "../../analytics/analytics.browser";
import type { CatalogItem } from "../../catalog/catalog.types";
import { prepareLink, preparedLink } from "../../sharing/sharing.browser";
import { buildImageSections } from "../build.image";
import { encodeBuildLink } from "../build.link";
import type { Build } from "../build.types";
import { buildImageFile, ShareButton, type ShareLink } from "./ShareDialog";

/** A short stored link, or a self-contained one when it cannot be stored. */
async function createLink(rootBuild: Build): Promise<ShareLink> {
  const token = await encodeBuildLink(rootBuild);
  const short =
    preparedLink(token) ??
    (navigator.onLine
      ? await Promise.race([
          prepareLink(token).catch(() => undefined),
          new Promise<undefined>((resolve) =>
            setTimeout(() => resolve(undefined), 4000),
          ),
        ])
      : undefined);
  return short
    ? { href: short, label: short.replace(/^https?:\/\//, "") }
    : {
        href: `${window.location.origin}/build#build=${token}`,
        // The self-contained link is far too long to print on the image.
        label: "mddex.net",
      };
}

export function ShareBuildButton({
  rootBuild,
  build,
  variantIndex,
  catalog,
  compact,
}: {
  /** The whole build; the link opens it with every variant. */
  rootBuild: Build;
  /** The variant on screen; the image shows only this one. */
  build: Build;
  variantIndex?: number;
  catalog: ReadonlyMap<string, CatalogItem>;
  compact?: boolean;
}) {
  return (
    <ShareButton
      compact={compact}
      createLink={() => createLink(rootBuild)}
      createImage={(link) =>
        buildImageFile({
          game: 2,
          name: rootBuild.name,
          variant:
            variantIndex === undefined
              ? undefined
              : { index: variantIndex, name: build.name },
          sections: buildImageSections(build, catalog),
          link,
        })
      }
      onShared={() => trackEvent("build_shared")}
    />
  );
}
