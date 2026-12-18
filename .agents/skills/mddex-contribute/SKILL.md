---
name: mddex-contribute
description: Take a change someone asked for in MDDEX from idea to an open pull request, for people who do not know Git or GitHub. Use whenever someone wants to add, fix or improve something in MDDEX and send it to the project.
---

# mddex-contribute

Follow `AGENTS.md`. This skill covers the parts people get stuck on.

## Before changing anything

- Run `git status` and `git branch --show-current`. If there is unfinished work from an earlier session, ask whether to continue it or start fresh; never throw it away.
- Start new work from the latest project state: `git fetch origin main` then `git switch -c contribution/<short-name> origin/main`.

## While working

- Keep one request per pull request. If they ask for a second, unrelated thing, finish and submit the first.
- Stay light on tokens: only read files relevant to the request, and run scoped checks while iterating (`npm run catalog:check`, a single unit test, or the matching browser test from `AGENTS.md`) instead of running `npm run verify` repeatedly.
- Show the result with `npm run dev` (and `npm run screenshot -- <path>` for visual or catalog changes) and wait for them to say it is what they wanted before submitting.
- Run `npm run review-level` early. If it says **careful**, tell them now, in plain words, which part is sensitive and why.

## Submitting

1. Write the description to a temporary file outside the repo (for example `/tmp/pr.md`) using the headings in `.github/pull_request_template.md`. Write it for a reader who has not seen this conversation: what changed for a visitor of the site, why, how you checked it, anything you could not check. Say that an AI agent wrote the change and name it.
2. Run `npm run submit -- --title "<what changed, under 70 characters>" --body-file /tmp/pr.md`. Add `--dry-run` first if you want to see the plan.
3. If it stops:
   - **Checks failed** — fix the cause and run it again. Never remove or loosen the check.
   - **Not signed in to GitHub** — ask the person to run `gh auth login` in the terminal, choose GitHub.com, HTTPS and "Login with a web browser". If they have no account, they create a free one at github.com first. If `gh` is missing, install it from https://cli.github.com.
4. Give them the link it prints. Explain: for first-time contributors, automatic checks wait for the maintainer to approve running them; once started they take about 15 minutes, then the maintainer reviews the change and they will get GitHub emails about it.

## After submitting

- To see how it is going: `gh pr checks <link>` and `gh pr view <link> --comments`.
- If a check failed on GitHub: inspect only the failed log with `gh run view <run-id> --log-failed` (or download the `playwright-report` artifact on browser test failures), fix the cause on the same branch, and run the same `npm run submit` command again. It updates the existing pull request.
- When it is merged, the change goes live with the next deployment of the site. Catalog changes go live when the maintainer publishes the catalog.

## Never

Push to `main`, force-push, merge the pull request yourself, edit files under `.github/` to get a check to pass, or commit files the person did not intend (check the file list `npm run submit` prints).
