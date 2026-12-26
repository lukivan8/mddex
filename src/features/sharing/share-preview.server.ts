import { decodeBuildLink } from "../builds/build.link";
import { loadCatalog } from "../catalog/catalog.loader";
import { sharePreview, type SharePreview } from "./share-preview";

const crawlers =
  /bot\b|facebookexternalhit|whatsapp|slack|telegram|skype|iframely|embedly|cardyb|mastodon|vkshare/i;

const shareId = (request: Request) => {
  const url = new URL(request.url);
  const id = url.searchParams.get("share");
  return url.pathname === "/build" && id && /^[A-Za-z0-9_-]{22}$/.test(id)
    ? id
    : undefined;
};

export const isLinkPreviewRequest = (request: Request) =>
  request.method === "GET" &&
  crawlers.test(request.headers.get("User-Agent") ?? "") &&
  !!shareId(request);

async function loadPreview(id: string, db: D1Database) {
  const [row, items] = await Promise.all([
    db
      .prepare("SELECT token FROM build_links WHERE id = ?")
      .bind(id)
      .first<{ token: string }>(),
    loadCatalog(undefined, AbortSignal.timeout(3000)),
  ]);
  return row
    ? sharePreview(
        await decodeBuildLink(row.token),
        new Map(items.map((item) => [item.slug, item])),
      )
    : undefined;
}

function rewrite(response: Response, preview: SharePreview) {
  const content = (value: string) => ({
    element: (element: Element) => {
      element.setAttribute("content", value);
    },
  });
  const rewriter = new HTMLRewriter()
    .on('meta[property="og:title"]', content(preview.title))
    .on('meta[name="twitter:title"]', content(preview.title))
    .on('meta[property="og:description"]', content(preview.description))
    .on('meta[name="twitter:description"]', content(preview.description));
  if (preview.image) {
    const remove = {
      element: (element: Element) => {
        element.remove();
      },
    };
    rewriter
      .on('meta[property="og:image"]', content(preview.image))
      .on('meta[property="og:image:secure_url"]', content(preview.image))
      .on('meta[name="twitter:image"]', content(preview.image))
      // Item artwork is a small icon, not the 1200x630 site banner.
      .on('meta[name="twitter:card"]', content("summary"))
      .on('meta[property="og:image:type"]', remove)
      .on('meta[property="og:image:width"]', remove)
      .on('meta[property="og:image:height"]', remove)
      .on('meta[property="og:image:alt"]', content(preview.description))
      .on('meta[name="twitter:image:alt"]', content(preview.description));
  }
  return rewriter.transform(response);
}

/** Describe the shared build in link previews; keep the default on any failure. */
export async function withSharePreview(
  request: Request,
  response: Response,
  db: D1Database,
): Promise<Response> {
  const id = shareId(request);
  if (!id || !response.ok) return response;
  const preview = await loadPreview(id, db).catch(() => undefined);
  return preview ? rewrite(response, preview) : response;
}
