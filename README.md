# MDDEX

**[mddex.net](https://mddex.net)** — a free build maker and item catalog for Minecraft Dungeons 2. Plan a loadout, compare gear, track your collection, share builds.

MDDEX is open source and built to be changed by its community. **You do not need to know how to code to contribute**: describe what you want to an AI coding agent and it does the rest, including sending your change to the project.

Unofficial fan project. Not affiliated with Mojang or Microsoft.

## Contribute with an AI agent

1. Install an AI coding agent that can work with files on your computer, for example [Claude Code](https://claude.com/claude-code) or [Codex](https://openai.com/codex).
2. Open it in an empty folder and paste:

   > Clone https://github.com/lukivan8/mddex, read AGENTS.md and set the project up. Then help me with this: **(describe your idea, fix or correction here)**

3. The agent sets everything up, makes the change and gives you a local address to open in your browser so you can see it.
4. When you are happy, tell it to submit. It will ask you to sign in to GitHub once (a free account is enough), then send your change as a proposal and give you a link.
5. Automatic checks run, the maintainer reviews it, and once merged it goes live on mddex.net.

Good first contributions: fix a wrong stat or description, add a missing item or image, improve a page layout, add a small feature to the build maker or tracker.

Just want to report something? [Open an issue](https://github.com/lukivan8/mddex/issues/new/choose) — no tools needed.

## How review works

| Change | Review |
| --- | --- |
| Catalog data (items, stats, images) | Automatic validation, quick review. Goes live when the maintainer publishes the catalog. |
| How the site looks and works | Automatic tests, normal review. |
| Sharing, community builds, the server, saved-data formats, project automation | Thorough review. These can break things for everyone, so they take longer. |

Every proposal is labelled automatically with its review level. The full rules are in [CONTRIBUTING.md](CONTRIBUTING.md).

## Run it yourself

Needs [Node.js](https://nodejs.org) 22 (see `.nvmrc`). No accounts, keys or database setup.

```sh
git clone https://github.com/lukivan8/mddex.git
cd mddex
npm ci
npm run setup
npm run dev
```

Open the address it prints. The app runs with the catalog from the `catalog/` folder, so what you see is what is in your copy.

## Make your own version

You are free to copy MDDEX and run your own site with your own changes. See [docs/run-your-own.md](docs/run-your-own.md).

## What is in here

| Folder | Contents |
| --- | --- |
| `catalog/` | Every item, mob, location and effect as plain files, with images. [How it works](catalog/README.md). |
| `src/` | The website: build maker, catalog pages, resources, community builds. |
| `e2e/` | Browser tests. |
| `tools/` | Catalog build and validation, review-level rules. |
| `docs/` | [App reference](docs/app-reference.md), [architecture](docs/architecture.md), [maintaining](docs/maintaining.md). |

Built with TanStack Start, React, TypeScript, HeroUI and Tailwind CSS, running on Cloudflare Workers. Builds and collections are stored in your browser; only sharing links and community builds use the server.

## Licence

Code: [MIT](LICENSE). Game content (names, stats, artwork) belongs to its owners and is not covered — see [NOTICE.md](NOTICE.md).
