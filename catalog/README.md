# The catalog

Everything MDDEX knows about the game lives here as plain files. The site is built from them; there is no database.

```
catalog/
  entries/<category>/<slug>.json   one file per item, mob, location, effect...
  shared/<name>.json               data used by several entries
  images/<file>                    artwork
```

## An entry

```json
{
  "slug": "artifact-example",
  "category": "artifact",
  "type": "artifact",
  "variation": "Example Artifact",
  "image": "images/example.png",
  "source_url": "https://...",
  "evidence_note": "Where this came from and any doubts",
  "description": "Short effect text",
  "game_data": { "schema_version": 1, "availability": "available", "kind": "artifact" }
}
```

- **`slug`** is the permanent identity and must equal the file name. Saved builds and shared links store slugs, so **never rename one**.
- **`category`** must equal the folder name. Categories: `melee_weapon`, `ranged_weapon`, `armor`, `artifact`, `talisman`, `enchantment`, `gear_effect`, `status`, `mob`, `location`, `pet`, `cape`.
- **`type`**: for `melee_weapon` one of axes, daggers, hammers, spears, staves, swords, other; for `ranged_weapon` bows, crossbows, other; for `armor` head, torso, legs, feet; for `gear_effect` defense, attack, utility. Every other category repeats the category name.
- **`variation`** is the name shown on the site.
- **`image`** and the values in **`artwork`** are written as `images/<file name>` and must exist in `catalog/images/`.
- **`source_url`** is required: a link to where the information comes from.
- **`game_data`** holds the structured details (stats, effects, drops, quests). Copy the shape from a similar entry. Links to other entries use `"catalog_slug": "<their slug>"` and must point at an entry that exists.

## Shared data

When a value is `{"$shared": "quest_graph"}`, the real content is `shared/quest_graph.json`. It is used by more than one entry, so editing it changes all of them. Shared blocks with a name ending in letters and digits (for example `map_context.c949d66f`) were split out automatically; rename one if you give it a clearer name, and update the entries that refer to it.

## Checking and viewing

```sh
npm run catalog:check   # validates everything, explains each problem
npm run dev             # runs the site with this catalog; reload the page after editing
```

The check fails on: invalid JSON, a file name that does not match its slug, an unknown category or type, duplicate names, a missing image or source, links to entries that do not exist, and images or shared files nothing uses.

## Publishing

Merging a change does not change the live site's catalog. The maintainer publishes it with the **Publish catalog** workflow on GitHub, which rebuilds the release from these files, uploads it, verifies every uploaded file and only then makes it live. The published version is a fingerprint of the content: the same files always give the same version.

## Rights

Names, descriptions, numbers and artwork here describe a game owned by others and are not covered by the project's MIT licence. See [NOTICE.md](../NOTICE.md).
