# Changelog

All notable changes to Sea Dragon. Versions follow [Semantic Versioning](https://semver.org/):
MAJOR for big game changes, MINOR for new features, PATCH for fixes.

## [1.4.3] - 2026-12-19

- Boosters are one charge timer: it fills 15 seconds per cell while you glide, and diving winds it back, 3 seconds per second of dive, so each full cell still gives a 5-second dive
- The phone BOOST button ring follows the same timer, and its badge counts full cells

## [1.4.2] - 2026-12-19

- Seabirds fly by day only and fade away at night
- Day soundscape now has seabirds alongside the waves: gull cries, laughing gulls and tern calls
- Phones: the BOOST button moves to the bottom left; its border is the 15-second recharge ring and the badge shows how many boosters you have, so the separate boost card is hidden
- Phones: double tap anywhere to boost as well; keep the second tap held to keep diving (a quick double tap gives a short burst)

## [1.4.1] - 2026-12-19

- Booster slots are back to the lightning-bolt style, now with fill levels
- Recharging fills empty slots first, then the most-used one, and a refill always takes the full 15 seconds however much was used
- Diving uses the most-used slot first
- Boats keep their distance: the one behind slows down and they never overlap; two boats no longer moor at the same spot
- Diving under a boat is safe, and the dragon stays down until it is clear of the hull before surfacing

## [1.4.0] - 2026-12-19

- Boosters shown as battery cells that charge up and drain while diving; the bar under them is only the timer to the next booster and stays until all cells are full
- Boost card shows Gliding or Diving
- Two lighthouses on two far-apart islands; at night they sweep a rotating beam and flash
- Boats now sail from island to island on real sea routes, starting beside an island; fleet of 3 small, 2 medium and 1 big boat, each size with its own speed and wake
- The big boat runs between the two lighthouses, calling at other islands on the way
- Seabirds fly between islands and circle over them
- Crabs on the beaches; shy ones walk out of the water when the dragon comes close and slip back when it leaves
- Tide now also sets boat speed (Calm slower, Storm faster)

## [1.3.0] - 2026-12-19

- Swim speed button on the play screen: 1× (default) → 2× → 3× → 1×; your choice is saved
- New desktop keys: arrows to swim, S for speed, Space to dash, Esc to pause (WASD and P removed)
- Dash now adds one full speed step: 1× becomes 2×, 2× becomes 3×, 3× becomes 4×
- Boosters charge every 15 seconds instead of every minute, still up to 3 at a time
- Movement is checked in small steps so high speeds never skip past rocks or boats

## [1.2.0] - 2026-12-18

- Sea creatures keep appearing at random once unlocked (up to 6 at a time) and fade away after 12–20 seconds
- Night has its own sea life: fish become shrimp, starfish become seahorses, jellyfish become glowing jellies and octopuses become squid
- Big gold fish (a giant gold shrimp at night) appears every 100 fish caught: +500 points and +5 length

## [1.1.0] - 2026-12-18

- Sea creatures now unlock in tiers with their own points: starfish +20 after 10 fish, jellyfish +50 after 20, octopus +100 after 50
- Soft beach soundscape in the background (waves and gulls), made with Web Audio, no sound files
- Night mode: darker lagoon, glowing fish and boat lanterns, fireflies drifting around every island, and night sounds (crickets, frogs, owls, night birds)
- Beach sound, effects and night mode toggles on the start screen; the sound button is gone from the play screen

## [1.0.0] - 2026-12-18

First public version.

- Top-down tropical lagoon with a new random map every game: islands with palms and sand, sandbars, rocky islets and boats sailing loops
- Waves rolling onto every shore
- Fish, golden bonus fish, and sea creatures after 10 fish: jellyfish, octopus and starfish (+10 each)
- Combos up to ×5 and levels that raise the tide speed
- A booster every minute of play: hold boost to dive underwater as a shadow, swim faster and pass under boats
- 10 dragon skins with scale textures
- Calm, Tides and Storm difficulties
- Best scores, run history and settings saved in localStorage
- Desktop (keyboard) and mobile (touch joystick + BOOST button) controls
