import { expect, it } from "vitest";
import { classify } from "./classify.mjs";

it("treats catalog-only changes as catalog", () => {
  expect(classify(["catalog/entries/armor/armor-x.json", "catalog/images/x.png"]).level).toBe("catalog");
});

it("treats ordinary interface changes as standard", () => {
  expect(classify(["src/features/builds/BuildPage.tsx", "src/styles.css", "catalog/entries/armor/armor-x.json"]).level).toBe("standard");
});

it.each([
  "src/server.ts",
  "src/features/sharing/sharing.browser.ts",
  "src/features/community/community.server.ts",
  "src/features/analytics/analytics.server.ts",
  "migrations/0006_new.sql",
  "wrangler.jsonc",
  "src/features/builds/build.db.ts",
  ".github/workflows/ci.yml",
  ".github/review-levels.json",
  "tools/catalog/publish.mjs",
  "package.json",
  "AGENTS.md",
  ".agents/skills/mddex-contribute/SKILL.md",
])("requires careful review for %s", (file) => {
  const result = classify(["src/styles.css", file]);
  expect(result.level).toBe("careful");
  expect(result.groups.flatMap((group) => group.files)).toEqual([file]);
});

it("has nothing to say about an empty change", () => {
  expect(classify([]).level).toBe("standard");
});
