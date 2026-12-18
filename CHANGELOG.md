# Changelog

All notable changes to Sea Dragon. Versions follow [Semantic Versioning](https://semver.org/):
MAJOR for big game changes, MINOR for new features, PATCH for fixes.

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
