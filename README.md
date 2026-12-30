# Dead Weight

An offline puzzle game by ragebait labs. Get every piece on the seesaw and keep it level for three seconds. Sizes and labels lie. The seesaw never does.

This is a test version (0.2.1) for trying out the mechanics: 96 levels in 8 worlds, an endless mode where weights keep dropping faster, tips, stars and haptics.

## Folders

| Folder | What is in it |
|---|---|
| `game/` | The game. `rules.js` has the rules and no drawing, `game.js` has the screens, touch, haptics and drawing |
| `levels/` | One JSON file per level, and `catalog.json` with the worlds in order. See [docs/level-format.md](docs/level-format.md) |
| `tools/` | Build scripts and level tools |
| `android/` | The small Android app that shows the game and drives the vibration motor. It has no internet permission |

## Run it

```
python3 tools/build.py
```

Then open `build/web/index.html` in a browser. iPhone browsers can't vibrate, so test haptics in the Android app. To build that, see the top of `tools/build_apk.sh`.

## Levels

```
node tools/check_levels.js            # every level: can it be finished, is par right, are the hints true
node tools/check_levels.js w03_l04    # one level
node tools/make_levels.js             # writes missing drafts and rewrites every level without "keep": true
```

`make_levels.js` overwrites levels, so add `"keep": true` to any level you edit by hand.

`tools/play_all.js` finishes every level by dragging in simulated phones. It needs Playwright.

The fonts, Syne and Space Grotesk, are under the SIL Open Font License.
