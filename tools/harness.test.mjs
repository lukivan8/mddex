import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { repoRoot } from "./catalog/lib.mjs";
import { findSubmitProblems } from "../scripts/submit.mjs";

const pkg = JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8"));
const agentsMd = readFileSync(join(repoRoot, "AGENTS.md"), "utf8");
const skillsRoot = join(repoRoot, ".agents/skills");
const skillFiles = readdirSync(skillsRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => join(skillsRoot, entry.name, "SKILL.md"))
  .filter((file) => existsSync(file));

it("every npm script named in AGENTS.md and skills exists in package.json", () => {
  const scripts = new Set(Object.keys(pkg.scripts));
  const missing = [];
  for (const file of [join(repoRoot, "AGENTS.md"), ...skillFiles]) {
    const content = readFileSync(file, "utf8");
    for (const match of content.matchAll(/\bnpm run ([a-z0-9:_-]+)/g)) {
      if (!scripts.has(match[1])) missing.push(`${file}: npm run ${match[1]}`);
    }
  }
  expect(missing).toEqual([]);
});

it("every repository path referenced in AGENTS.md exists", () => {
  const missing = [];
  const pathToken = /`((?:\.github|\.agents|catalog|src|e2e|docs|tools|scripts)\/[A-Za-z0-9._/-]+)`/g;
  for (const match of agentsMd.matchAll(pathToken)) {
    const target = match[1];
    if (target.includes("<") || target.includes("*")) continue;
    if (!existsSync(join(repoRoot, target))) missing.push(target);
  }
  for (const match of agentsMd.matchAll(/\]\((docs\/[A-Za-z0-9._/-]+)\)/g)) {
    if (!existsSync(join(repoRoot, match[1]))) missing.push(match[1]);
  }
  expect(missing).toEqual([]);
});

it("maintainer-only skills mark themselves clearly in their descriptions", () => {
  for (const name of ["mddex-release", "mddex-analytics", "mddex-assets"]) {
    const content = readFileSync(join(skillsRoot, name, "SKILL.md"), "utf8");
    expect(content, `${name} should start description with "Maintainer only:"`).toMatch(
      /^description:\s*Maintainer only:/m,
    );
  }
});

it("submit safety check blocks secret files and in-repo PR body files", () => {
  expect(
    findSubmitProblems(["src/App.tsx", ".env.example"], {
      bodyFile: "/tmp/mddex-pr.md",
      root: repoRoot,
    }),
  ).toEqual([]);

  const secretProblems = findSubmitProblems(
    [".env", ".dev.vars", "secrets/prod.key", "src/App.tsx"],
    { bodyFile: join(repoRoot, "pr.md"), root: repoRoot },
  );
  expect(secretProblems).toHaveLength(4);
  expect(secretProblems.join("\n")).toMatch(/--body-file/);
  expect(secretProblems.join("\n")).toMatch(/\.env/);
  expect(secretProblems.join("\n")).toMatch(/\.dev\.vars/);
  expect(secretProblems.join("\n")).toMatch(/prod\.key/);
});
