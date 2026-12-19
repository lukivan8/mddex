<p align="center">
  <a href="https://mddex.net"><img src="docs/assets/banner.png" alt="MDDEX — Minecraft Dungeons 2 Build Maker and Item Catalog" width="100%"></a>
</p>

<h2 align="center"><a href="https://mddex.net">Open the app → mddex.net</a></h2>
<p align="center"><strong>Plan loadouts, compare weapons, and browse the catalog right in your browser — no account required.</strong></p>

<p align="center">
  <a href="https://github.com/lukivan8/mddex/actions/workflows/ci.yml"><img src="https://github.com/lukivan8/mddex/actions/workflows/ci.yml/badge.svg" alt="Verify"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-0e7490" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/storage-local--first-0e7490" alt="Local-first">
  <a href="https://github.com/lukivan8/mddex/stargazers"><img src="https://img.shields.io/github/stars/lukivan8/mddex?style=flat&color=0e7490" alt="GitHub stars"></a>
</p>

# MDDEX

**A free, open-source build maker and item catalog for Minecraft Dungeons 2.** Plan loadouts, compare melee and ranged movesets, track item collection and quests, and share builds with a link. Builds and tracker progress stay in your browser; only share links and community posts use the server.

**You do not need to know how to code to contribute:** describe what you want to an AI coding agent and it handles the setup, edits, checks, and pull request for you.

## Support MDDEX

MDDEX is free, has no ads, and is maintained in spare time.

- **Star the repository.** If MDDEX is useful to you, a ⭐ at the top of this page helps other players and contributors find it.
- **Support the maintainer.** Donations help cover hosting and the time spent keeping the catalog current.

<p>
  <a href="https://www.buymeacoffee.com/lukivan8"><img src="https://img.buymeacoffee.com/button-api/?text=Buy%20me%20a%20coffee&emoji=%E2%98%95&slug=lukivan8&button_colour=FFDD00&font_colour=000000&font_family=Cookie&outline_colour=000000&coffee_colour=ffffff" alt="Buy me a coffee" height="50"></a>
</p>

## What is inside

- **Build maker.** Equip melee, ranged, armor, artifacts, enchantments, and gear effects with live eligibility rules, soul/cooldown costs, and stacked summary stats.
- **Item catalog & dossiers.** Browse weapons, armor, artifacts, talismans, enchantments, effects, mobs, locations, and cosmetics with power scaling, drop sources, and side-by-side weapon comparison.
- **Resources & trackers.** Track collected gear, plan farm routes, follow the quest dependency graph, and explore Soul Storm routes and melee charts.
- **Share & community.** Export builds as compact share links or publish them to the community board.
- **In-repo catalog.** Every item, mob, location, and image lives as plain JSON and WebP/PNG files under `catalog/` — no CMS or database account needed to edit game data.

## Contribute with an AI agent

1. Install an AI coding agent that can work with files on your computer, such as [Claude Code](https://claude.com/claude-code) or [Codex](https://openai.com/codex).
2. Open it in an empty folder and paste:

   > Clone https://github.com/lukivan8/mddex, read AGENTS.md and set the project up. Then help me with this: **(describe your idea, fix or correction here)**

3. The agent sets everything up, makes the change, and gives you a local address to open in your browser so you can inspect the result.
4. When you are happy, tell it to submit. It asks you to sign in to GitHub once (a free account is enough), runs the checks, and opens a pull request with a link.
5. Automatic checks run, the maintainer reviews it, and once merged it goes live on [mddex.net](https://mddex.net).

Good first contributions: fix a wrong stat or description, add a missing item or image, improve a page layout, or add a small feature to the build maker or tracker. Just want to report something? [Open an issue](https://github.com/lukivan8/mddex/issues/new/choose) — no tools needed.

## Run it locally

Needs [Node.js](https://nodejs.org) 22 (see [`.nvmrc`](.nvmrc)). No accounts, API keys, or external database setup required.

```sh
git clone https://github.com/lukivan8/mddex.git
cd mddex
npm ci
npm run setup
npm run dev
```

- **App:** `http://localhost:3000`
- **Local catalog server:** `http://localhost:3050/latest.json` (auto-rebuilds when you edit files under `catalog/`)

## Make your own version

You are free to fork MDDEX and host your own site with your own changes or custom catalog. See [docs/run-your-own.md](docs/run-your-own.md).

## How review works

Changes are reviewed according to the risk tiers in [`.github/review-levels.json`](.github/review-levels.json) (`npm run review-level`):

| Level | Scope | Review |
| --- | --- | --- |
| `catalog` | `catalog/` data and images only | Automatic schema & smoke checks, quick review. Goes live when the maintainer publishes the catalog. |
| `standard` | UI, build maker, catalog pages, resources | Automatic tests, normal review. |
| `careful` | Sharing, community, server, storage formats, migrations, automation, rules | Thorough review to protect saved loadouts, shared links, and site security. |

## Repository layout

| Folder | Contents |
| --- | --- |
| `catalog/` | Every item, mob, location, and effect as plain files, plus images. See [`catalog/README.md`](catalog/README.md). |
| `src/` | TanStack Start + React + TypeScript + HeroUI + Tailwind CSS application on Cloudflare Workers. |
| `e2e/` | Playwright browser tests (including a real-catalog smoke test). |
| `tools/` | Deterministic catalog build/validation, review-level classifier, and harness checks. |
| `scripts/` | Local dev server (`dev.mjs`), screenshot helper (`screenshot.mjs`), setup doctor, and PR submitter. |
| `docs/` | App reference, architecture, self-hosting, and maintainer docs. |

[App reference](docs/app-reference.md) · [Architecture](docs/architecture.md) · [Catalog guide](catalog/README.md) · [Contributing](CONTRIBUTING.md) · [Run your own](docs/run-your-own.md) · [Maintaining](docs/maintaining.md)

---

Code: [MIT](LICENSE). Game content (names, stats, artwork) belongs to its owners and is not covered — see [NOTICE.md](NOTICE.md). Unofficial fan project; not affiliated with Mojang or Microsoft.
