# Sea Dragon

A snake game on a tropical lagoon, seen from above. Swim your sea dragon through a randomly generated reef, eat fish to grow longer, and dodge sand, rocky islets, boats and your own tail.

Plain HTML, CSS and JavaScript — no build step, no dependencies.

## Play

Open `index.html` in a browser, or serve the folder locally:

```bash
npx serve .
```

## Controls

| | Desktop | Mobile |
|---|---|---|
| Swim | Arrow keys | Press anywhere and drag |
| Boost (dive) | Hold Space | Hold BOOST, or double tap anywhere |
| Swim speed 1× / 2× / 3× | S | Speed button |
| Pause | Esc | Pause button |

## Features

- New random map every game: islands with palms and sand, sandbars, rocky islets and two lighthouses
- Boats sailing between islands (3 small, 2 medium, 1 big), seabirds and beach crabs
- Waves rolling onto every shore
- Fish, golden bonus fish, and sea creatures that unlock as you go: starfish +20 (10 fish), jellyfish +50 (20 fish), octopus +100 (50 fish)
- A big gold fish every 100 fish caught (+500)
- At night fish become shrimp, and starfish, jellyfish and octopus become seahorses, glowing jellies and squid
- Soft beach soundscape, and a night mode with fireflies around the islands and night sounds (toggles on the start screen)
- Combos up to ×5 and levels that raise the tide speed
- Boost charge fills 15 seconds per cell (up to 3); each cell gives a 5-second dive, which winds the timer back 3 seconds per second: hold boost to dive underwater as a shadow and swim faster (and pass under boats)
- 10 dragon skins with scale textures
- Calm, Tides and Storm difficulties
- Best scores, run history and settings saved in `localStorage`
- Works on desktop and mobile (touch joystick, safe areas, landscape)

## Versions and releases

The version lives in one place: `version.js`. It shows on the start and pause screens.

To release a new version:

1. Bump `SEA_DRAGON_VERSION` in `version.js` (e.g. `1.0.0` → `1.1.0`).
2. Add what changed to `CHANGELOG.md`.
3. Commit and push to `main`.

## Deploy

Every push to `main` publishes the game to GitHub Pages through `.github/workflows/deploy.yml`:
the build stamps the commit id into the version label, adds cache-busting to the CSS/JS links,
deploys, and creates a `v<version>` git tag the first time a version is pushed.

Both deploys use the same build script, `scripts/build.sh`, which writes the site to `_site/`.

- GitHub Pages: https://rajatbyte.github.io/sea-dragon/
- Vercel: connected to this repo through `vercel.json`; every push to `main` deploys to production and other branches get preview links.

## Files

- `index.html` — page, HUD and menus
- `style.css` — layout and responsive styles
- `game.js` — game logic and canvas rendering
- `version.js` — current version
- `CHANGELOG.md` — release notes
- `scripts/build.sh` — builds `_site/` for deploys
- `.github/workflows/deploy.yml` — GitHub Pages deploy
- `vercel.json` — Vercel config
