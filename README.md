# CG Seige

Original browser FPS (5v5 team deathmatch, US vs German; 1 player + 9 bots; base for a future nuclear-plans raid mode). Plain JavaScript + three.js r128 from a CDN. No build step: open `index.html`.

## Working on this (for AI assistants — save tokens)
Read only the file you need. Every file starts with a one-line comment saying what it holds. Planned work is in `PLAN.md`.

| File | What's in it |
|---|---|
| `index.html` | HUD markup, CSS, script load order |
| `js/config.js` | `CFG` tunables (team size, kill goal, damage, fire rate, speeds, stance heights) |
| `js/scene.js` | renderer, sky shader, lights, textures, materials |
| `js/sketch.js` | the hand-drawn map as data (pixel coords of the scan) + `sk()` pixel-to-world conversion |
| `js/map.js` | builds the map from sketch.js: trenches, bridges, ladders, hills, bunker, houses, gun house, cars, trees + collision (`collide`, `groundAt`) |
| `js/nav.js` | bot pathfinding grid, cover spots, line-of-sight test |
| `js/entities.js` | teams and uniforms, soldier/rifle models, entity objects, effects, team spawns |
| `js/ragdoll.js` | bullet reactions: sprung joints, leg knockdown, death ragdoll physics, shootable bodies |
| `js/settings.js` | controls editor (button positions/sizes, look speed); defaults are `CONTROLS` in config.js |
| `js/input.js` | keyboard/mouse/touch, crouch→prone button |
| `js/blood.js` | wound stains, spray, splatter, drips, death pools |
| `js/combat.js` | shared movement physics, shooting, damage, match end |
| `js/bots.js` | bot vision, detection, aim, combat tactics (cover hops, peeking, upstairs windows), spacing, posing |
| `js/squad.js` | team AI: shared sightings, running the plan's routes and jobs, helping, German plan changes, danger memory, radio feed |
| `js/plays.js` | playbook plans (waypoints and jobs), ranks, route lines |
| `js/commands.js` | follow, cover fire, fall back, regroup: ranges, rank override, bot behaviour |
| `js/mapview.js` | paints the colour map (plan view background; `map.html` shows it big) |
| `js/tactics-ui.js` | top-right box: plan map and chat toggle, plan and command buttons, keys |
| `js/main.js` | frame loop, camera, leaderboard/HUD |

Scripts are classic (non-module) and share globals; they load in the order listed in `index.html`, so keep that order.

Rules: make small targeted edits, don't rewrite whole files, commit with a short message describing the change.
