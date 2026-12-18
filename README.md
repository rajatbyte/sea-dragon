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
| Swim | WASD / arrow keys | Press anywhere and drag |
| Boost (dive) | Hold Space | Hold BOOST |
| Pause | P / Esc | Pause button |
| Mute | M | Sound button |

## Features

- New random map every game: islands with palms and sand, sandbars, rocky islets and boats sailing loops
- Waves rolling onto every shore
- Fish, golden bonus fish, and after 10 fish: jellyfish, octopus and starfish (+10 each)
- Combos up to ×5 and levels that raise the tide speed
- A booster every minute of play: hold boost to dive underwater as a shadow and swim faster (and pass under boats)
- 10 dragon skins with scale textures
- Calm, Tides and Storm difficulties
- Best scores, run history and settings saved in `localStorage`
- Works on desktop and mobile (touch joystick, safe areas, landscape)

## Files

- `index.html` — page, HUD and menus
- `style.css` — layout and responsive styles
- `game.js` — game logic and canvas rendering
