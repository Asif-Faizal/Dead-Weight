# Dead Weight level files (schema 1)

One JSON file per level in `levels/`, named by its id, the same way as Wrong Way. `catalog.json` lists the worlds and their levels in playing order.

| Field | Meaning |
|---|---|
| `schema_version` | 1 |
| `level_id`, `world_id`, `code`, `name` | Stable id, and what players see |
| `content_version` | Raise it when the level changes |
| `mechanics` | Any of `lying_labels`, `grows`, `twins`, `crooked`, `switches`. Must match what the level uses |
| `objective` | `{"type": "balance", "hold": 3}`, hold in seconds |
| `par` | Fewest placements without a slam. The checker works it out |
| `slam_at` | How far off level counts as a slam. 5 if left out |
| `lean` | Hidden extra weight on the left. Negative means the right |
| `switches` | `true` if the lean changes side after a slam |
| `fake_praise` | `true` if the game says "well done." one second early |
| `hint` | One true line shown during the level |
| `keep` | `true` stops `make_levels.js` from overwriting a level you edited |
| `pieces` | 2 to 8 pieces, see below |

A piece has `shape`, `label` (what it claims, 1 or 2 characters) and `weight` (the truth, 1 to 20).
Shapes: `crate` `ball` `block` `pebble` `feather` `slab` `tall` `cube` `wedge` `ring`.

- `"trick": "grows", "max": 4` gains 1 every time it is lifted, and goes back to 1 after `max`.
- `"trick": "twin", "pair": "a"` weighs nothing unless both twins of the pair are on the same side. Needs no shape. Pairs are `a` and `b`.

## Adding or changing a level

No code is needed. Write the file, list it in `catalog.json`, then run `node tools/check_levels.js w03_l04` (or `w03` for a world, or nothing for all). It reports a file the game would refuse, a level that cannot be finished without a slam, a wrong par, a hint that is not true, and copies.
