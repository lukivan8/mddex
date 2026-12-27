# Contributing to MDDEX

Everyone is welcome, with or without programming experience. The easy path is in the [README](README.md#contribute-with-an-ai-agent): give your idea to an AI agent and let it follow [AGENTS.md](AGENTS.md). This page is the same process written for people.

## The process

1. Get the project running: `npm ci`, `npm run setup`, `npm run dev` (Node.js 22, see `.nvmrc`).
2. Make your change on a branch — never on `main`.
3. Run `npm run check`. It must pass.
4. Run `npm run submit -- --title "..." --body-file <description file>`. It re-runs the checks, commits, pushes (to your fork if you do not have write access) and opens the pull request. You can also open the pull request by hand.
5. GitHub runs the full checks, including browser tests. The maintainer reviews and merges.

## The rules

1. **Nothing goes straight to `main`.** It deploys to the live site. Every change is a pull request.
2. **Checks are never weakened to get a change in.** No deleting or skipping tests, lint rules, type checks or catalog validation. If you think a check is wrong, say so in the pull request.
3. **Sensitive parts get a thorough review.** Sharing, community builds, the server, database migrations, saved-loadout formats, dependencies, automation and these rules — the exact list is [.github/review-levels.json](.github/review-levels.json). Touch them only when the change needs it, and expect it to take longer. `npm run review-level` tells you where your change stands.
4. **People's saved data must survive.** Loadouts and tracker progress live in visitors' browsers. New versions must keep reading what older versions saved.
5. **Catalog facts need a source.** No invented or guessed game data. See [catalog/README.md](catalog/README.md).
6. **No secrets, and no new dependencies without a reason.**
7. **One topic per pull request**, described honestly: what changed, why, how it was checked, what was not checked.

AI-written contributions are welcome and held to the same rules. Say which agent you used.

## What the checks cover

| Command | Covers | Time |
| --- | --- | --- |
| `npm run check` | TypeScript, ESLint, unit tests, catalog validation | about a minute |
| `npm run verify` | The above plus setup doctor, the production build and Chromium browser tests against it — what GitHub runs, there split across parallel jobs | a few minutes |

Browser tests use prepared test data on port 3100, never the live site. To run one file: `CI=true npx playwright test e2e/build.spec.ts --workers=1` (first time: `npx playwright install chromium`).

## Catalog changes

The catalog is plain JSON files and images under `catalog/`. `npm run dev` shows your edits after a page reload. Merged catalog changes go live when the maintainer runs the publish workflow; this is deliberate, so the live catalog only changes on purpose.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Anything odd after pulling new changes | `npm ci`, `npm run setup`, then `npm run doctor` |
| "Missing D1 table" | `npm run setup` |
| Port 3000, 3050 or 3100 in use | Stop your other copy, or `npm run dev -- --port 3001` / `CATALOG_PORT=3051 npm run dev` |
| Browser tests cannot find a browser | `npx playwright install chromium` (Linux: add `--with-deps`) |
| Catalog check fails | Read the message: it names the file and the problem |
| A saved loadout will not load | Do not clear browser storage; report it with the steps |

For how the pieces fit together, see [docs/architecture.md](docs/architecture.md). Maintainer procedures are in [docs/maintaining.md](docs/maintaining.md).
