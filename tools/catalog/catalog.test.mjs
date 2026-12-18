import { expect, it } from "vitest";
import { buildRelease, loadSource, validateEntries, validateRelease } from "./lib.mjs";
import { catalogSchema } from "../../src/features/catalog/catalog.schema";

const entry = (overrides = {}) => ({
  where: `catalog/entries/artifact/${overrides.slug ?? "artifact-test"}.json`,
  item: {
    slug: "artifact-test", category: "artifact", type: "artifact", variation: "Test",
    image: "../../images/a.png", source_url: "https://example.com/", ...overrides,
  },
});

it("the catalog in this repository is valid and builds a release the app accepts", () => {
  const source = loadSource();
  expect(source.errors).toEqual([]);
  const release = buildRelease(source);
  const bytes = new Map(release.objects.map((object) => [object.path, object.bytes]));
  const summary = validateRelease({ latest: release.latest, manifest: release.manifest, readFile: (path) => bytes.get(path) });
  expect(summary.entries).toBe(source.catalog.length);
  // The app must be able to read exactly what would be published.
  const index = JSON.parse(bytes.get("catalog-index.json"));
  const parsed = catalogSchema.safeParse(index);
  if (!parsed.success) {
    const details = parsed.error.issues.slice(0, 20).map((issue) => {
      const entryIndex = typeof issue.path[0] === "number" ? issue.path[0] : -1;
      const slug = entryIndex >= 0 ? index[entryIndex]?.slug ?? `#${entryIndex}` : "(root)";
      const field = issue.path.slice(entryIndex >= 0 ? 1 : 0).join(".") || "(entry)";
      return `  - ${slug} [${field}]: ${issue.message}`;
    });
    expect.fail(`catalog-index.json failed app schema validation:\n${details.join("\n")}`);
  }
}, 60_000);

it("building twice gives the same version", () => {
  expect(buildRelease(loadSource()).version).toBe(buildRelease(loadSource()).version);
}, 60_000);

it("accepts a minimal valid entry", () => {
  expect(validateEntries([entry()])).toEqual([]);
});

it.each([
  ["a bad slug", { slug: "Bad Slug" }, /slug/],
  ["a missing name", { variation: " " }, /variation/],
  ["a type that does not belong to the category", { type: "swords" }, /type "swords" is not allowed/],
  ["a missing source link", { source_url: "wikipedia" }, /source_url/],
  ["a missing image", { image: null }, /"image" is required/],
  ["a link to an entry that does not exist", { game_data: { schema_version: 1, availability: "available", kind: "artifact", drop: { catalog_slug: "mob-nobody" } } }, /not an entry in the catalog/],
  ["incomplete game data", { game_data: { kind: "artifact" } }, /game_data/],
  ["tier effects on a non-enchantment", { tier_effects: { 1: "x" } }, /tier_effects/],
])("rejects %s", (_label, overrides, message) => {
  expect(validateEntries([entry(overrides)]).join("\n")).toMatch(message);
});

it("rejects two entries with the same slug or the same name", () => {
  const errors = validateEntries([entry(), entry()]).join("\n");
  expect(errors).toMatch(/used by more than one entry/);
  expect(errors).toMatch(/same name and category/);
});
