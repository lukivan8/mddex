# Maintaining MDDEX

For the maintainer. Contributors do not need this page.

## One-time GitHub settings

These are not stored in the repository and must be set in GitHub's settings:

- **Branch protection on `main`**: require a pull request, require the `verify` check (it passes only when every job in `ci.yml` passed), require review from code owners, block force pushes.
- **Actions → General**: require approval for workflows from first-time contributors.
- **Environment `catalog-production`**: add yourself as required reviewer and add the secrets `CLOUDFLARE_API_TOKEN` (R2 object read and write on the catalog bucket only) and `CLOUDFLARE_ACCOUNT_ID`, and the variable `CATALOG_BUCKET`.
- **Security → Private vulnerability reporting**: enable.

## Reviewing a pull request

Keep reviews simple and proportional to the risk level defined in `.github/review-levels.json` (appended to PR descriptions by `npm run submit`, or run `npm run review-level` locally):

1. **Unblock CI (first-time contributors only):** click **Approve and run** on the `Verify` workflow in the PR if it is waiting for approval.
2. **Read the PR description:** check *What changed*, *How it was checked* (including anything NOT checked), *Screenshots*, and *Sources*.
3. **Review by level:**
   - `catalog` — data only. Read the diff, click the `source_url` to confirm the facts, verify `Verify` is green, merge, then run **Publish catalog** below.
   - `standard` — interface and features. Skim the diff and screenshots; if you want to try it locally, run `gh pr checkout <number> && npm run dev`. Merge when `Verify` is green.
   - `careful` — sharing, community, server, storage formats, migrations, dependencies, automation or the rules. Read every line. Compatibility with existing shared links and saved loadouts matters more than the feature.
4. **Fold in agent feedback:** if the PR's *Agent feedback* section mentions a point where the agent got stuck, update `AGENTS.md` or the relevant skill so the next contributor doesn't hit it.

## Deploying the app

Merging to `main` deploys: Cloudflare Workers Builds runs `npm run ci:build` and then `wrangler deploy`. Versioning, changelog, tags and database migrations are described in [release.md](release.md). Apply new migrations with `npm run db:migrate:remote` before merging code that needs them.

## Publishing the catalog

1. Merge the catalog changes to `main`.
2. GitHub → Actions → **Publish catalog** → Run workflow. Leave "dry run" on first: it prints what would be added, removed and changed compared with the live catalog.
3. Run it again with "dry run" off and approve the `catalog-production` deployment.

The workflow builds the release from `catalog/`, uploads missing images, uploads the release files, checks the size and hash R2 stored for every object (downloading any it cannot confirm that way), and only then moves `latest.json`. A failure before the last step leaves the live catalog untouched. Old releases stay in the bucket; to roll back, revert the catalog change on `main` and publish again.

The site picks up a new catalog without a redeploy.

## Catalog history

Until December 2026 the catalog was authored in a private Directus database and published from one machine. `catalog/` was imported from the last release published that way (`8d8e3a51147d7072`) and rebuilds to the identical version. `tools/catalog/import-release.mjs` is the importer. The earlier research evidence and review history are archived privately and are not part of this repository.

## Known limits

- A fresh page load needs the network: there is no service worker.
- Summary stacking is additive by design; it is not a combat simulator.
- Community lists return full snapshots with offset paging and are not cached.
- The catalog detail cache in the browser has no eviction budget.
- `npm audit` reports advisories in the development toolchain; review before upgrading and do not use `npm audit fix --force`.
- Analytics delivery is best effort. The daily report schedule lives outside this repository.
