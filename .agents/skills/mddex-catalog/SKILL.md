---
name: mddex-catalog
description: Add or correct MDDEX catalog data — items, mobs, locations, enchantments, effects and their images — in the catalog/ folder, and check the result locally.
---

# mddex-catalog

Read `catalog/README.md` first. The catalog is plain files; no database or account is needed.

1. **Find the entry**: `ls catalog/entries/<category>/` or search for the display name with `grep -rl '"variation": "<Name>"' catalog/entries`.
2. **Edit the smallest thing.** To correct a value, change it in the entry file. If the value is `{"$shared": "<name>"}`, the real data is in `catalog/shared/<name>.json` and is used by several entries — changing it changes all of them, which is usually what you want for shared facts.
3. **New entry**: copy the most similar existing entry in the same category, give it a new `slug` (file name must match), and replace every field. Remove fields you cannot source; do not leave another item's data in place. Never change the `slug` of an existing entry — saved builds and shared links refer to it.
4. **Image**: put the file in `catalog/images/` and refer to it as `"images/<file name>"`. Use the game's own icon for the item, PNG or WebP, ideally square.
5. **Sources**: set `source_url` to the page the facts come from. Do not guess numbers. If something is unknown, leave it out and say so in the description.
6. **Check**: `npm run catalog:check`. Errors name the file and what is wrong.
7. **Look at it**: `npm run dev`, open the item in the Catalog and try it in the Build page. If it is equipment, confirm it can be picked in the right slot and its effects and enchantments look right.
8. Submit with the `mddex-contribute` skill. Catalog changes go live when the maintainer publishes the catalog, not when the pull request is merged.

The app decides what can be equipped where from `category`, `type` and the `game_data` fields listed in `coreFields` in `tools/catalog/lib.mjs`. A new *kind* of thing (a new category, slot or rule) needs an app change too; say so instead of forcing it into the data.
