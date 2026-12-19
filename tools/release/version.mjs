import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("../../", import.meta.url));
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DLC_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PACKAGE_VERSION_RE =
  /^(\d{4})\.([1-9]\d?)\.([1-9]\d?)-([a-z0-9]+(?:-[a-z0-9]+)*)(?:\.([2-9]\d*))?$/;

export function slugifyDlc(input) {
  if (typeof input !== "string") {
    throw new Error("DLC name must be a non-empty string.");
  }
  const slug = input
    .trim()
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!slug || !DLC_SLUG_RE.test(slug)) {
    throw new Error(`Invalid DLC name "${input}". Expected letters or digits.`);
  }
  return slug;
}

export function titleCaseSlug(slug) {
  return slug
    .split("-")
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
    .join(" ");
}

export function parseIsoDate(dateStr) {
  if (typeof dateStr !== "string") {
    throw new Error("Date must be a YYYY-MM-DD string.");
  }
  const match = DATE_RE.exec(dateStr.trim());
  if (!match) {
    throw new Error(`Invalid date "${dateStr}". Expected YYYY-MM-DD.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    throw new Error(`Calendar date "${dateStr}" does not exist.`);
  }
  return {
    year,
    month,
    day,
    iso: `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
  };
}

export function todayIsoDate(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatDlcVersion({ dlc, date = todayIsoDate(), rev } = {}) {
  if (!dlc || typeof dlc !== "string" || !dlc.trim()) {
    throw new Error("A DLC name or slug is required (e.g. --dlc \"The Humblers Awaken\").");
  }
  const dlcSlug = slugifyDlc(dlc);
  const trimmedDlc = dlc.trim();
  const dlcName = trimmedDlc === dlcSlug ? titleCaseSlug(dlcSlug) : trimmedDlc;
  const parsedDate = parseIsoDate(date);

  let normalizedRev = null;
  if (rev !== undefined && rev !== null && rev !== "") {
    const num = Number(rev);
    if (!Number.isInteger(num) || num < 1) {
      throw new Error(`Invalid revision "${rev}". Expected a positive integer.`);
    }
    if (num >= 2) {
      normalizedRev = num;
    }
  }

  const revSuffix = normalizedRev ? `.${normalizedRev}` : "";
  const packageVersion = `${parsedDate.year}.${parsedDate.month}.${parsedDate.day}-${dlcSlug}${revSuffix}`;
  const tag = `${dlcSlug}-${parsedDate.iso}${revSuffix}`;
  const releaseTitle = normalizedRev
    ? `${dlcName} — ${parsedDate.iso} (rev ${normalizedRev})`
    : `${dlcName} — ${parsedDate.iso}`;
  const changelogHeading = `## ${releaseTitle} (\`${packageVersion}\`)`;

  return {
    dlcName,
    dlcSlug,
    date: parsedDate.iso,
    year: parsedDate.year,
    month: parsedDate.month,
    day: parsedDate.day,
    rev: normalizedRev,
    packageVersion,
    tag,
    releaseTitle,
    changelogHeading,
  };
}

export function parsePackageVersion(version) {
  if (typeof version !== "string") return null;
  const match = PACKAGE_VERSION_RE.exec(version.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dlcSlug = match[4];
  const rev = match[5] ? Number(match[5]) : null;
  const iso = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  try {
    parseIsoDate(iso);
  } catch {
    return null;
  }
  return formatDlcVersion({ dlc: dlcSlug, date: iso, rev });
}

function readCurrentPackageVersion(root = repoRoot) {
  const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
  return pkg.version;
}

function parseCliArgs(argv) {
  const opts = {
    dlc: undefined,
    date: undefined,
    rev: undefined,
    apply: false,
    nextRev: false,
    json: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dlc") opts.dlc = argv[++i];
    else if (arg === "--date") opts.date = argv[++i];
    else if (arg === "--rev") opts.rev = argv[++i];
    else if (arg === "--apply") opts.apply = true;
    else if (arg === "--next-rev") opts.nextRev = true;
    else if (arg === "--json") opts.json = true;
    else if (arg === "-h" || arg === "--help") opts.help = true;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return opts;
}

function printHelp() {
  console.log(`Usage: npm run release:version -- [options]

Inspect current version (no --dlc):
  npm run release:version

Preview a DLC + date release version:
  npm run release:version -- --dlc "The Humblers Awaken" [--date YYYY-MM-DD] [--rev N] [--next-rev]

Apply to package.json and package-lock.json:
  npm run release:version -- --dlc "The Humblers Awaken" [--date YYYY-MM-DD] --apply

Options:
  --dlc <name>      Latest DLC name or slug (e.g. "The Humblers Awaken")
  --date <iso>      Release date as YYYY-MM-DD (default: today)
  --rev <n>         Same-day revision number (>= 2)
  --next-rev        Auto-increment revision if current version matches DLC + date
  --apply           Update package.json and package-lock.json via npm version
  --json            Output machine-readable JSON
  -h, --help        Show this help`);
}

function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  const currentVersion = readCurrentPackageVersion();
  const currentParsed = parsePackageVersion(currentVersion);

  if (!opts.dlc) {
    if (opts.apply) {
      throw new Error("--apply requires --dlc \"<DLC Name>\".");
    }
    if (opts.json) {
      console.log(
        JSON.stringify(
          currentParsed
            ? { mode: "dlc-date", ...currentParsed }
            : { mode: "legacy-semver", packageVersion: currentVersion },
          null,
          2,
        ),
      );
      return;
    }
    if (currentParsed) {
      console.log(`Mode:      dlc-date`);
      console.log(`Package:   ${currentParsed.packageVersion}`);
      console.log(`Tag:       ${currentParsed.tag}`);
      console.log(`Title:     ${currentParsed.releaseTitle}`);
      console.log(`Changelog: ${currentParsed.changelogHeading}`);
    } else {
      console.log(`Mode:      legacy-semver`);
      console.log(`Package:   ${currentVersion}`);
    }
    return;
  }

  const date = opts.date ?? todayIsoDate();
  const targetSlug = slugifyDlc(opts.dlc);
  let rev = opts.rev;
  if (
    opts.nextRev &&
    rev === undefined &&
    currentParsed &&
    currentParsed.dlcSlug === targetSlug &&
    currentParsed.date === date
  ) {
    rev = (currentParsed.rev ?? 1) + 1;
  }

  const next = formatDlcVersion({ dlc: opts.dlc, date, rev });

  if (opts.apply) {
    if (currentVersion !== next.packageVersion) {
      execFileSync(
        "npm",
        ["version", next.packageVersion, "--no-git-tag-version"],
        { cwd: repoRoot, stdio: "inherit" },
      );
    }
  }

  if (opts.json) {
    console.log(JSON.stringify({ mode: "dlc-date", applied: opts.apply, ...next }, null, 2));
    return;
  }

  console.log(`Package:   ${next.packageVersion}`);
  console.log(`Tag:       ${next.tag}`);
  console.log(`Title:     ${next.releaseTitle}`);
  console.log(`Changelog: ${next.changelogHeading}`);
  if (opts.apply) {
    console.log(`Applied to package.json and package-lock.json.`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  }
}
