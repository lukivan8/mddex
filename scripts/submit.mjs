// Send the current work to the project as a pull request (a proposed change the
// maintainer reviews). Safe to run again: it updates the same proposal.
//   npm run submit -- --title "Short summary" --body-file <file with the description>
//   add --dry-run to see what would happen without committing, pushing or opening anything
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { changedFiles, classify, describe } from "../tools/review/classify.mjs";
import { repoRoot } from "../tools/catalog/lib.mjs";

const secretFilePattern = /^(?:\.env(?:\..+)?|\.dev\.vars(?:\..+)?|id_rsa|id_ed25519|.*\.(?:pem|key|p12|pfx))$/i;

export function findSubmitProblems(files, { bodyFile, root = repoRoot } = {}) {
  const problems = [];
  if (bodyFile) {
    const rel = relative(resolve(root), resolve(bodyFile));
    if (rel && !rel.startsWith("..") && !rel.startsWith("/")) {
      problems.push(`--body-file (${rel}) is inside the repository. Write it to a temporary directory (like /tmp) so it is not committed.`);
    }
  }
  for (const file of files) {
    const name = basename(file);
    if (name === ".env.example") continue;
    if (secretFilePattern.test(name)) {
      problems.push(`"${file}" looks like a local secret or credential file. Remove or ignore it before submitting.`);
    }
  }
  return problems;
}

function main() {
  const upstream = "lukivan8/mddex";
  const args = process.argv.slice(2);
  const option = (name) => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : undefined; };
  const dryRun = args.includes("--dry-run");
  const title = option("--title"), bodyFile = option("--body-file");
  const stop = (message) => { console.error(`\nCannot submit yet: ${message}`); process.exit(1); };
  const run = (command, commandArgs, { allowFailure = false } = {}) => {
    const result = spawnSync(command, commandArgs, { cwd: repoRoot, encoding: "utf8" });
    if (result.error?.code === "ENOENT") stop(`"${command}" is not installed.${command === "gh" ? " Install GitHub CLI from https://cli.github.com, then run: gh auth login" : ""}`);
    if (result.status !== 0 && !allowFailure) stop(`${command} ${commandArgs.join(" ")} failed:\n${result.stderr || result.stdout}`);
    return { ok: result.status === 0, out: (result.stdout || "").trim() };
  };
  const git = (...gitArgs) => run("git", gitArgs).out;
  const step = (text) => console.log(`\n== ${text}`);

  if (!title || title.length < 8) stop('pass --title "Short summary of the change" (at least 8 characters).');
  if (!bodyFile || !existsSync(bodyFile)) stop("pass --body-file <file> with the description, written from .github/pull_request_template.md.");
  const body = readFileSync(bodyFile, "utf8").trim();
  if (body.length < 80 || body.includes("<!--")) stop("the description is too short or still contains template placeholders. Describe what changed, why, and how it was checked.");

  step("Checking what changed");
  git("fetch", "--quiet", "origin", "main");
  const files = changedFiles();
  if (!files.length) stop("there are no changes compared with the main branch.");
  const problems = findSubmitProblems(files, { bodyFile, root: repoRoot });
  if (problems.length) stop(problems.join("\n"));

  const review = classify(files);
  console.log(`${files.length} file(s) changed:`);
  for (const file of files.slice(0, 25)) console.log(`  - ${file}`);
  if (files.length > 25) console.log(`  ... and ${files.length - 25} more`);
  console.log(describe(review).replaceAll("**", "").replaceAll("`", ""));

  step("Running the checks (types, code style, tests, catalog)");
  const checks = spawnSync("npm", ["run", "check"], { cwd: repoRoot, stdio: "inherit" });
  if (checks.status !== 0) stop("the checks failed. Fix what they report and run this again. Do not skip or weaken a check.");

  let branch = git("rev-parse", "--abbrev-ref", "HEAD");
  if (branch === "main" || branch === "HEAD") {
    branch = `contribution/${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48)}`;
    step(`Moving the work to its own branch: ${branch}`);
    if (!dryRun) git("switch", "-c", branch);
  }
  if (git("status", "--porcelain")) {
    step("Saving the changes (commit)");
    if (!dryRun) { git("add", "-A"); git("commit", "-m", title); }
  }

  step("Connecting to GitHub");
  if (!run("gh", ["auth", "status"], { allowFailure: true }).ok) stop("you are not signed in to GitHub. Run: gh auth login   (choose GitHub.com and sign in with the browser; a free account is enough), then run this again.");
  const login = run("gh", ["api", "user", "--jq", ".login"]).out;
  const permission = run("gh", ["repo", "view", upstream, "--json", "viewerPermission", "--jq", ".viewerPermission"]).out;
  const direct = ["ADMIN", "MAINTAIN", "WRITE"].includes(permission);
  const remote = direct ? "origin" : "fork";
  if (!direct && !git("remote").split("\n").includes("fork")) {
    step(`Creating your own copy of the project on GitHub (${login}/mddex)`);
    if (!dryRun) run("gh", ["repo", "fork", upstream, "--remote", "--remote-name", "fork"]);
  }

  const full = `${body}\n\n---\n${describe(review)}\n`;
  const head = direct ? branch : `${login}:${branch}`;
  if (dryRun) {
    console.log(`\nDry run: would push "${branch}" to ${direct ? upstream : `${login}/mddex`} and open a pull request titled "${title}".`);
    process.exit(0);
  }
  step("Uploading");
  git("push", "--set-upstream", remote, branch);
  const existing = run("gh", ["pr", "list", "--repo", upstream, "--head", branch, "--author", login, "--state", "open", "--json", "url", "--jq", ".[0].url"]).out;
  const descriptionFile = join(mkdtempSync(join(tmpdir(), "mddex-")), "body.md");
  writeFileSync(descriptionFile, full);
  let url = existing;
  if (existing) run("gh", ["pr", "edit", existing, "--title", title, "--body-file", descriptionFile]);
  else url = run("gh", ["pr", "create", "--repo", upstream, "--base", "main", "--head", head, "--title", title, "--body-file", descriptionFile]).out.split("\n").pop();

  console.log(`\nDone. The proposed change is here:\n  ${url}\n`);
  console.log("What happens next: for first-time contributors, automatic checks wait for the maintainer to approve running them; once started they take about 15 minutes, then the maintainer reviews the change.");
  console.log(review.level === "careful" ? "Because sensitive parts are touched, expect a slower, more thorough review." : "If the checks pass and the change makes sense, the maintainer merges it.");
  try { execFileSync("gh", ["pr", "checks", url, "--repo", upstream], { stdio: "ignore" }); } catch { /* checks may not have started yet */ }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
