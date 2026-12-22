# 🏮 Lantern Bay Grand Prix

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/karmilanerila/lantern-bay-grand-prix/rank.svg)
![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/karmilanerila/lantern-bay-grand-prix/reward.svg)

A complete 3D kart racer in the browser: eight lantern-lit karts race three
laps around a dusk coastline — past the lighthouse, through the harbour
hairpin, across the sandbar shortcut and under the finish gantry.

**Race craft**
- Drift bends with Shift to charge a two-stage drift boost; boost pads and
  the sandbar shortcut reward the brave racing line.
- Lantern item boxes hand out comeback items weighted by position:
  🏮 Lantern Boost, 🫧 Bubble Shield, 🖤 Ink Slick, ✨ Homing Firefly and
  the rare ⭐ Starfruit Surge for the back of the field. Hits spin you
  exactly once; a shield eats one hit.
- Seven AI rivals (Mira, Tomas, Pip, Odile, Bram, Suki, Old Fen) take
  racing lines, avoid each other, use items and rubber-band gently.
- Live position, lap counter, race clock, standings, minimap, speedometer,
  countdown start lights, pause, restart, synthesized engine/item/music
  audio with mute — no audio or image files, everything is code.

**Play:** serve `game/` with any static server (`node serve.ts`, then
http://localhost:8123) and open it in desktop Chrome. No network requests.
**Controls:** W A S D / arrows drive, Shift drift, Space or click uses the
item, hold the mouse to steer toward the pointer, P pause, M mute, R restart.

**Structure:** `game/src/track.js` (circuit spline, road, scenery),
`karts.js` (kart models, drivers, particles), `items.js` (item boxes,
pads, slicks, fireflies), `race.js` (driving, drift, AI, laps, positions),
`hud.js` (position/lap/standings/minimap), `audio.js` (synthesized sound),
`main.js` (sky, lighting, chase camera, input, menus). Three.js is vendored
as `game/vendor/three.module.min.js`. `main.ts` hands the game in with the
kit's `vendor/makefun-game.ts`.

MIT licensed. Original idea, art, names and sounds.
