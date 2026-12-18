// Decide how carefully a change must be reviewed, from the list of changed files.
// The rules live in .github/review-levels.json. Used by `npm run review-level`,
// `npm run submit` and the "Review level" GitHub workflow.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));

const toRegExp = (pattern) => new RegExp(`^${pattern.split("**").map((part) => part.split("*").map((text) => text.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join("[^/]*")).join(".*")}$`);

export function classify(files, rules = JSON.parse(readFileSync(new URL("../../.github/review-levels.json", import.meta.url), "utf8"))) {
  const groups = rules.careful
    .map((group) => ({ name: group.name, why: group.why, files: files.filter((file) => group.paths.some((pattern) => toRegExp(pattern).test(file))) }))
    .filter((group) => group.files.length);
  const level = groups.length ? "careful" : files.length && files.every((file) => file.startsWith("catalog/")) ? "catalog" : "standard";
  return { level, groups };
}

export function describe({ level, groups }) {
  if (level === "careful") {
    return ["**Review level: careful.** This change touches sensitive parts of the project, so the maintainer reviews it in depth before merging.", "",
      ...groups.flatMap((group) => [`- **${group.name}** — ${group.why}`, ...group.files.map((file) => `  - \`${file}\``)])].join("\n");
  }
  if (level === "catalog") return "**Review level: catalog.** Only catalog data changed. It goes live when the maintainer publishes the catalog.";
  return "**Review level: standard.** No sensitive parts of the project are touched.";
}

/** Files changed on this branch compared with the main branch, plus uncommitted work. */
export function changedFiles(base = "origin/main") {
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);
  let committed;
  try { committed = git("diff", "--name-only", `${base}...HEAD`); } catch { committed = []; }
  const uncommitted = git("status", "--porcelain", "--untracked-files=all").map((line) => line.slice(3).split(" -> ").pop());
  return [...new Set([...committed, ...uncommitted])].sort();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const fromFile = process.argv.indexOf("--files-from");
  const files = fromFile > 0 ? readFileSync(process.argv[fromFile + 1], "utf8").split("\n").filter(Boolean) : changedFiles();
  const result = classify(files);
  console.log(process.argv.includes("--level") ? result.level : describe(result));
}
