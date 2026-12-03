# BUILD-LOG — Me, Again

## Entry
- **Title:** Me, Again
- **Genre:** Puzzle (the jam's "Puzzle & casual" track)
- **Event:** OpenGame Game Jam #1 (opengame.io/jam), entry #1 of max 2 for this creator
- **Built:** 4 Dec 2026, during the jam window (kickoff 17 Nov 2026, entries close 18 Dec 2026 23:59 PT)
- **Tech:** hand-rolled Canvas 2D in vanilla JavaScript. Zero dependencies, zero external assets, zero runtime network calls. Everything (art, sound) is procedural in code.

## The game
A 2D cooperation puzzle where the second player is your own echo. Each level runs in loops:

1. You move your character and every move is recorded.
2. End the loop on the golden clock tile, or press L anywhere. Time resets.
3. An echo spawns at the start and replays your recorded moves exactly, one step for every step you take, while you control a fresh body.
4. Cooperate with your past self: the echo holds a pressure plate to keep a door open while you walk through, or pushes a crate onto a switch. Echoes are ghosts — spikes and ember cannot hurt them, but spikes end the live player's loop attempt.
5. Everybody — you and every echo — must reach an exit ring in the same loop to clear the room. An echo whose recording ends while it stands on the clock tile returns home safely.

Later levels allow up to 3 echoes (4 bodies on the board at once).

## Controls
- Move: Arrow keys or WASD
- Wait one beat (recorded, echoes remember it): Space
- End loop: L or Enter, or step on the clock tile
- Restart room from scratch: R
- Pause: Esc or P — Mute: M

## Contents
- **18 hand-designed levels** with a deliberate difficulty curve: movement → first echo and plate+door → the clock tile → crates → echo-pushed crates → spikes → two echoes → a door needing two plates held at once → long timing windows → crate+echo combinations → the ember gate (a hazard that only burns while its plate is free) → three echoes and three doors → a three-floor relay → a finale combining everything.
- **Level select** with locked/unlocked levels and a 1–3 star rating per level (loops used vs the level's par). Progress (unlocks, stars, mute) persists in localStorage, wrapped in try/catch so unavailable storage never breaks play.
- **Presentation:** two-tone art direction (deep ink + warm amber). The player is a warm solid amber; echoes are translucent ghosts in cyan, pink, and lime, numbered by loop. Movement is smoothly interpolated between tiles. Particles burst on door openings, absorptions, deaths, and level clears.
- **Sound:** fully synthesized WebAudio (steps, crate pushes, plate clicks, door slides, loop reset sweep, hazard death, exit chime, clear and win arpeggios). No audio files.
- Title screen, one-screen how-to-play, pause menu, level-clear screen, and a final win screen after level 18.

## Build decisions
- **Step-synchronized echoes:** time only advances when the player acts (one player step = one echo step). This makes replays deterministic and the puzzles fair; the smooth interpolation layer keeps movement from feeling tile-jumpy.
- **World resets each loop:** crates return to their start tiles, and echoes re-enact their own crate pushes during replay, so cooperation emerges from timing rather than persistent state.
- **Door rule:** a door opens only while *every* plate of its channel is held down (by a body or a crate), which enables the two-plates-at-once levels.
- **Ember rule:** ember tiles are lethal only while their channel plate is free; a crate parked on the plate keeps them cold — this is what lets a recorded path cross a hazard that a later loop re-crosses under a different body's timing.
- **Forgiving failure:** if the player reaches an exit while echoes are still out and no loops remain, the echoes finish their recorded routes on their own; if one still doesn't make it home, only the current loop attempt resets, never the whole level.
- Blocked moves never consume a step, so bumping a wall can't desynchronize an echo.

## Verification (all run headlessly in Chrome against the real step engine, 4 Dec 2026)
- Scripted solutions for all **18/18 levels clear**, each in exactly its par number of loops (3-star solutions exist for every level).
- Micro-tests passed: walls block without consuming a step; spike death resets only the current loop attempt; the L key ends a loop and spawns an echo; echoes replay in exact step sync; full reset clears all recordings; localStorage round-trip works.
- Title screen and live gameplay screenshotted and visually inspected (echo on the plate, door open, player passing through).
- Two design bugs were found and fixed during verification: an early win-condition flaw that let loop 1 clear multi-loop rooms, and the shipped package was re-verified after the fix (18/18 again).

## Package
`build/` folder = the deployable package, `index.html` at the root:
- index.html, style.css, game.js, BUILD-LOG.md — 4 files, ~57 KB total (caps: 4.0 GB packed / 25,000 files).
- Renders its first frame fully offline; no CDN, no fonts, no images, no audio files, no API keys, no payments/crypto/ads/login anywhere.

## Deployment state
Not yet deployed. The OpenGame CLI is not installed on this machine and deploying requires signing in to the creator's own OpenGame account. Remaining steps (for Mantri): install the OpenGame CLI per the jam page, sign in with his account, deploy this `build/` folder, and choose the Puzzle & casual genre on the deploy page.

## Touch controls (added 4 Dec 2026, post-build)
- On-screen D-pad (up/down/left/right, hold-to-repeat), a Wait button in the pad's centre, and Loop / Reset / Pause / Mute buttons. Shown only on touch devices (coarse pointer) or narrow screens (<= 760px), and only while a room is in play or paused; the stage shrinks to leave a bottom band for the pad. Desktop rendering and layout are unchanged.
- Implementation: the buttons dispatch the exact same `keydown` events (same `code` values) the keyboard handler consumes. No game logic was touched; the step engine, recordings and solutions are byte-identical in behaviour.

## Re-verification after the touch change (4 Dec 2026, headless Chrome)
- Zero console/page errors across desktop and mobile runs.
- Scripted solutions still clear level 1 (R x5) and level 2 (echo holds the plate) exactly as before; real CDP keyboard events still move the player.
- Mobile viewport (390x844, coarse pointer): touch pad renders on screen during play; five taps on the on-screen Right button cleared level 1 end-to-end; the on-screen Loop button ended a loop and spawned the echo.
