import { execFileSync } from "node:child_process";
import { extname } from "node:path";
import { expect, test } from "@playwright/test";
import { buildRelease, loadSource, repoRoot } from "../tools/catalog/lib.mjs";
import { itemPath } from "../src/features/catalog-details/catalog-detail.model";

const mimeTypes: Record<string, string> = {
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".avif": "image/avif",
};

function changedEntrySlugs(): string[] {
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: repoRoot, encoding: "utf8" })
      .split("\n")
      .filter(Boolean);
  let committed: string[] = [];
  try {
    committed = git("diff", "--name-only", "origin/main...HEAD", "--", "catalog/entries");
  } catch {
    // origin/main may not exist in shallow clones
  }
  const uncommitted = git(
    "status",
    "--porcelain",
    "--untracked-files=all",
    "--",
    "catalog/entries",
  ).map((line) => line.slice(3).split(" -> ").pop() ?? "");
  return [
    ...new Set(
      [...committed, ...uncommitted]
        .filter((file) => file.startsWith("catalog/entries/") && file.endsWith(".json"))
        .map((file) => file.split("/").pop()!.replace(/\.json$/, "")),
    ),
  ].sort();
}

test("real catalog entries render cleanly without runtime errors", async ({ page }) => {
  const source = loadSource();
  expect(source.errors).toEqual([]);
  const release = buildRelease(source);
  const byReleasePath = new Map<string, Buffer | string>();
  const bySharedPath = new Map<string, Buffer | string>();
  for (const object of release.objects) {
    if (object.sharedPath) bySharedPath.set(`/${object.sharedPath}`, object.bytes);
    else byReleasePath.set(`/releases/${release.version}/${object.path}`, object.bytes);
  }
  byReleasePath.set(
    `/releases/${release.version}/manifest.json`,
    JSON.stringify(release.manifest),
  );

  await page.route("**/latest.json", (route) =>
    route.fulfill({ json: release.latest }),
  );
  await page.route(`**/releases/${release.version}/**`, (route) => {
    const pathname = new URL(route.request().url()).pathname;
    const body = byReleasePath.get(pathname);
    if (body === undefined) return route.fulfill({ status: 404, body: "Not found" });
    return route.fulfill({
      status: 200,
      contentType: mimeTypes[extname(pathname)] ?? "application/octet-stream",
      body,
    });
  });
  await page.route("**/images/**", (route) => {
    const pathname = new URL(route.request().url()).pathname;
    const body = bySharedPath.get(pathname);
    if (body === undefined) return route.fulfill({ status: 404, body: "Not found" });
    return route.fulfill({
      status: 200,
      contentType: mimeTypes[extname(pathname)] ?? "application/octet-stream",
      body,
    });
  });

  const bySlug = new Map(source.catalog.map((item) => [item.slug, item]));
  const changed = changedEntrySlugs()
    .map((slug) => bySlug.get(slug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  // Visit changed entries (capped at 15 so large catalog imports stay fast),
  // or one representative entry per category when no catalog entries changed.
  let targets = changed.slice(0, 15);
  if (!targets.length) {
    const seen = new Set<string>();
    targets = source.catalog.filter((item) => {
      if (seen.has(item.category)) return false;
      seen.add(item.category);
      return true;
    });
  }

  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/collection");
  await expect(
    page.locator(".catalog-body > div:not(.collection-skeleton) .item-card").first(),
  ).toBeVisible();

  for (const entry of targets) {
    const url = itemPath({
      slug: entry.slug,
      category: entry.category,
      game_data: { slug: entry.game_data?.slug },
    });
    await page.evaluate((nextUrl) => {
      window.history.pushState({}, "", nextUrl);
      window.dispatchEvent(new PopStateEvent("popstate"));
    }, url);
    await expect(page.locator("h1")).toHaveText(entry.variation);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      `${entry.slug} (${url}) overflows horizontally`,
    ).toBe(true);
  }
  expect(pageErrors).toEqual([]);
});
