# MDDEX — instructions for AI agents

MDDEX (mddex.net) is a free, open-source build maker and item catalog for Minecraft Dungeons 2. The person you are helping may not be a programmer and may not know what Git, a branch or a pull request is. **You do the technical work. They describe what they want and look at the result.**

Contributors may be on free or low token-limit plans. The app is a simple frontend with local catalog files — **stay frugal**: read only the files you need (search `catalog/entries/` with `grep`/`ls`, never scan it), run only the scoped check for what you changed while iterating, and leave the full test suite to `npm run submit` and CI.

## How every contribution goes

1. **Set up** (first time only): `npm ci`, then `npm run setup`. If anything is missing, `npm run doctor` says what. Details: `.agents/skills/mddex-setup/SKILL.md`.
2. **Understand the request.** Ask about what they want to see, in plain words. Do not ask them technical questions you can answer by reading the code.
3. **Make the change** in the smallest set of files that does the job. See the map below.
4. **Show them.** Run `npm run dev` and give them the address to open (catalog edits show after a page reload). For visual or catalog changes, run `npm run screenshot -- <path>` to check desktop and mobile yourself and save images they can attach to the pull request.
5. **Check.** While iterating, run the fast check for what you touched (`npm run catalog:check` for catalog data, `npx vitest run <file>` for unit tests, or `CI=true npx playwright test e2e/<file> --workers=1` for the matching browser test below). Add or update a test for new behaviour. Before submitting, `npm run check` must pass.
6. **Submit.** Write the description from `.github/pull_request_template.md` into a temporary file outside the repo (for example `/tmp/pr.md`), then run `npm run submit -- --title "..." --body-file /tmp/pr.md`. It runs `npm run check`, saves the work, creates the person's own copy on GitHub if needed, and opens the pull request. Give them the link and tell them what happens next. Details: `.agents/skills/mddex-contribute/SKILL.md`.

The only thing the person must do themselves is sign in to GitHub once (`gh auth login`). Walk them through it when `npm run submit` asks.

## Rules

1. **Never push to `main`, and never force-push.** `main` deploys to the live site. All changes go through `npm run submit`.
2. **Never weaken a check to make it pass.** Do not delete, skip or loosen tests, lint rules, type checks or catalog validation. If a check is wrong, say so in the description and let the maintainer decide.
3. **Stay out of the sensitive parts unless the request needs them.** They are listed in `.github/review-levels.json` (server, sharing, community, saved-loadout storage, database migrations, automation, dependencies, these rules). `npm run review-level` tells you whether your change touches them. If it does, tell the person it will get a slower, more thorough review, and keep that part as small as possible.
4. **Never lose people's saved data.** Loadouts and tracker progress live in visitors' browsers. Changes to stored formats must keep reading the old format. Never clear storage to fix a problem.
5. **Catalog facts need a source.** Do not invent game data. Every entry has a `source_url`; say in the description where new information comes from.
6. **No secrets.** Never commit passwords, tokens or keys. Local development needs none.
7. **Do not add dependencies** unless the request cannot reasonably be done without one, and say why in the description.
8. **Be honest in the description.** Say what you checked and what you could not check.

## Map

| I want to change... | Look in | Matching browser test |
| --- | --- | --- |
| An item, mob, location, effect or image | `catalog/` — read `catalog/README.md` | `e2e/catalog-smoke.spec.ts` |
| The build maker | `src/features/builds/` | `e2e/build.spec.ts` |
| Catalog pages and item details | `src/features/collection/`, `src/features/catalog-details/` | `e2e/collection.spec.ts`, `e2e/catalog-details.spec.ts` |
| Tools under Resources (tracker, planner, quests, Soul Storm) | `src/features/resources/` | `e2e/resources.spec.ts`, `e2e/item-tracker.spec.ts`, `e2e/planner.spec.ts`, `e2e/quests.spec.ts` |
| Pages and addresses | `src/routes/` (the route tree file is generated; do not edit it) | matching feature test above |
| Shared look and components | `src/components/`, `src/styles.css`, `src/heroui.css` | `e2e/layout-stability.spec.ts`, `e2e/mobile-navigation.spec.ts` |
| Sharing links, community builds, analytics, server | sensitive — see rule 3 | `e2e/sharing.spec.ts`, `e2e/community.spec.ts` |
| Browser tests / unit tests | `e2e/` / next to the code as `*.test.ts` | — |

More detail when you need it: [app reference](docs/app-reference.md), [architecture](docs/architecture.md).

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Run the app locally with the catalog from this folder |
| `npm run screenshot -- <path>` | Save desktop and mobile screenshots of the running app to a temp folder |
| `npm run catalog:check` | Validate the catalog only (~2 seconds), with plain-language errors |
| `npm run check` | Types, code style, unit tests and catalog validation — required before submitting |
| `npm run verify` | Full CI suite including all browser tests (slow — usually let CI run this) |
| `npm run review-level` | Say whether the current change touches sensitive parts |
| `npm run submit` | Check, save and send the change as a pull request |
| `npm run doctor` | Diagnose the local setup |

Use the Node version in `.nvmrc`. Browser tests use port 3100; the app uses 3000 and the local catalog 3050.

## Making their own copy

Anyone may copy the project and run their own version; see [docs/run-your-own.md](docs/run-your-own.md). In a copy, these rules still make a good default, but the owner of the copy decides.

## Maintainer-only work

Releasing the app, publishing the catalog, analytics and brand assets are the maintainer's tasks: [docs/maintaining.md](docs/maintaining.md), [docs/release.md](docs/release.md), and the `mddex-release`, `mddex-analytics`, `mddex-assets` skills. Releases use **DLC + Date** versioning (`<dlc-slug>-YYYY-MM-DD` tags and `YYYY.M.D-<dlc-slug>` package versions via `npm run release:version`). Do not do these for a contributor.
