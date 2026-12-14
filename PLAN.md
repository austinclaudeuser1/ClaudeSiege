# Tactics update: playbook, local chat, commands

Status: **stages 1 to 4 built, stage 5 sim-checked (needs playtesting)** (playbook, plan view, ranks, bots run routes and jobs, German leader, player commands, quiet chat, covered pushes, bots ordering each other). Next: tune from your playtesting. Build one stage at a time, in order. Each stage must leave the game playable.

Goal: a coordinated, readable strategy FPS. One plan set at the start, clear jobs, a quiet chat that only says things that matter.

## 1. Rules

### Ranks
- Each team ranks its soldiers #1 to #5, fixed for the match. The player is always US #1. The German #1 is one of their bots.
- Only #1 can pick a new plan or call a full regroup.
- Anyone can give a small command (follow, cover fire, fall back). A higher rank overrides a lower one.

### Plans
- A plan is set when the match starts and **stays** until #1 changes it or calls regroup. No timers.
- A plan has 5 routes, one per soldier. Each job goes to the soldier closest to that route; a job already claimed by someone closer is taken.
- New plan: everyone switches to it right away. A respawned soldier goes back to their route.
- **The plan is a plan, not a dictated outcome.** Lines aren't set paths. Bots take other routes, windows, floors or buildings when the fight calls for it.
- Example: a long range soldier can use any window or storey of their building, or leave it and move to another building when enemies are spotted elsewhere and help is needed.
- Every job adapts like this: go where needed, then pick the job back up from wherever makes sense.
- The game does not reset or fix a drifting plan by itself. **It's on #1 (the player) to regroup or make a new plan** so things don't go haywire. The German #1 does the same for their team.

### Jobs (the symbol at the end of a route)
**The game never explains these symbols on screen.** Players learn them.

| Symbol | Job | Bot behaviour |
|---|---|---|
| Gun | Attacker | Keeps advancing when it is reasonably safe, and attacks. Calls "pushing, cover me". |
| Wall | Support | Stays near an attacker, stays behind cover, gives cover fire. |
| Reticle | Long range | Gets to a firing position, usually an upstairs window, and engages from far off. |
| Shield | Guard | Stays further back with a wide view and stops surprise attacks. |

With 5 soldiers and 4 jobs, each plan doubles one job.

### Player commands
| Button | Who hears it | Ends when |
|---|---|---|
| Follow | The nearest free teammate within 18m. Press again to add another. | "End" (shown under Follow), or death. They then rejoin the plan, or just fight and survive if that isn't realistic. |
| Cover fire | Teammates within 30m | Cancel, or 4 seconds |
| Fall back | Teammates within 30m | Cancel. Otherwise they go all the way to base, moving cover to cover. |
| Regroup | Whole team, any distance. #1 only. | A new plan is picked. The current plan ends and everyone works back to base. |

If nobody is in range, the chat says so instead of failing silently.

### Chat
- Shows only soldiers within 25m, plus your own commands and the replies. Regroup and new plan are shown at any distance.
- Only planning messages: "I'm pushing, cover me", "Copy that", "Covering", "Following you", "Falling back", "Can't, pinned".
- No kill, contact, death or job chatter.
- A bot that says it is pushing waits 1.5s, then goes. It does not wait for a reply. A nearby teammate **must actually fire** at the threat, or the pusher is likely to die.
- At most one new line every 2s, except replies to the player.

### Bots using commands
Bots give each other follow, cover fire and fall back orders under the same ranges and ranks. Most are silent; the chat shows only what a nearby player would need to react to.

### Staying alive beats obeying
A bot may refuse or delay an order if carrying it out means crossing a watched open stretch with no cover, or if it is badly hurt and pinned. It says "Can't, pinned" when the order came from the player.

## 2. Screen

### Top right: one main box, two views
- Views: **Plan** and **Chat**. A small button sits to the left of the main box, top edges level, about 1/5 of its width. Tapping it swaps views. It shows a dot when a chat line arrives while Plan is open.
- Ammo and weapon boxes shift left to make room.
- The main box grows from 48 to about 60 units square so five routes are readable on a phone.

### Plan view
- Header: plan name and a **swap** button (#1 only). Tapping it moves to the next plan in the playbook.
- The whole map, flat and plain: buildings as blank squares, no cover or detail. Your base is at the bottom, and the map does not rotate.
- 5 routes drawn like football plays, each with a start circle and a job symbol at the end. **Green** start = your route. **Blue** starts = bots.
- The lines are live: each starts at that soldier's current position and is redrawn about 3 times a second as the shortest route to the end that avoids where teammates have been dying. So you can see where your team is. No enemy markers.
- After regroup the routes are cleared and the swap button is highlighted.

### Chat view
- Message lines, then Follow / Cover fire / Fall back buttons. End or Cancel appears under whichever is active. Regroup sits in the top right corner.

### Desktop keys
The mouse is captured while playing, so every button needs a key: `1` follow, `2` cover fire, `3` fall back (press again to end or cancel), `4` regroup, `Tab` swap view, `F` next plan.

## 3. Playbook
Hand-written plans, not randomly generated, so each route has a reason. Start with 5:

| Plan | Idea |
|---|---|
| Right Strongpoint | Take the two-storey houses on the right as a firing base, push the crossroads under it. |
| Left Hook | Attackers swing wide left and hit from the side while the rest pin the middle. |
| Pincer | One attack team each side, long range watches the centre. |
| Hammer | Attacker and support go up the middle cover to cover, both flanks protected. |
| Hold the Line | Two shields, two long range, one attacker probing. |

- Routes are lists of waypoints in `js/plays.js`, written from the US side.
- The Germans use the same playbook turned 180 degrees. The town is not symmetrical, so each waypoint snaps to walkable ground and long range spots are chosen per side.
- The German #1 keeps a plan until it is clearly failing (for example 4 deaths with no kills), then picks another. At most one change per 45s.

### Route rules
Every route is designed by hand for a reason. No random or auto-generated lines.

**Where each job's line ends** (the drawing and the starting aim, not a spot the bot is locked to)
| Job | Must end |
|---|---|
| Reticle | Inside a building, at a window (upstairs where there is one) that can really see what the plan is attacking. |
| Gun | At the objective, arriving from the side the plan calls for. |
| Wall | Beside solid cover, close to its attacker's route, with a clear shot past the attacker. |
| Shield | Behind the attack, at cover with a wide view of the way enemies would sneak in. |

**How lines are drawn**
- Go around buildings and cover, never through a wall. A line enters a building only through a door or window.
- Follow cover and building edges; cross open street at the shortest point.
- The drawn line is the intended path, with corners smoothed. Bots follow it when it's reasonable and leave it when it isn't.
- Routes don't pile on top of each other. Where two must share a stretch, draw them side by side so both can be followed.
- A route may loop around a building when that gets a better angle.
- The map still shows only buildings, so a bend around small cover is smoothed out unless it matters to the plan.

**Checks before a plan ships**
- A script confirms every route is walkable from base to end, no segment cuts a wall, every reticle end is inside a building with line of sight to the objective, and every wall and shield end is next to cover.
- Each plan is then looked at as a picture for readability.
- Both sides are checked separately, since the town isn't perfectly symmetrical. Where turning a route 180 degrees breaks a rule, the German side gets its own waypoints.

### The map
- The two halves are laid out separately, so routes are intent only: waypoints snap to walkable ground and long range ends are moved into the nearest house with a window facing the objective (`reticleSpot` in `js/plays.js`).
- Nothing may be drawn flat under the whole map below street level: it shows up as a false floor inside trenches and craters.

## 4. Code layout
| File | Change |
|---|---|
| `js/plays.js` (new) | Plan data: names, routes, jobs |
| `js/squad.js` | Ranks, plan state, orders and overrides, command ranges. Remove timed plans and the callout spam. |
| `js/bots.js` | Job behaviour, cover fire (shoot at a known position), follow, fall back |
| `js/tactics-ui.js` (new) | Main box, plan drawing, chat, buttons, keys |
| `index.html`, `js/input.js` | Layout and touch handling for the new buttons |

Silent sharing of enemy sightings between bots stays; it just no longer prints.

## 5. Build stages
1. **Playbook and plan view.** Plan data, drawing, swap button, view toggle, ranks. Check: every plan passes the route rules above, the box fits phone landscape, portrait and desktop.
2. **Bots run the plan.** Four job behaviours, no timed plan changes, German leader. Check in simulation: bots carry out their jobs, move to help when needed, and stay reasonably spread.
3. **Player commands.** Follow, cover fire, fall back, regroup, end and cancel, keys. Check: ranges, rank override, timeouts, death and respawn.
4. **Chat and bot-to-bot teamwork.** Quiet messages, "cover me" pushes with real suppressing fire. Check: a covered push survives more often than an uncovered one, and the message rate stays low.
5. **Tune from playtesting.** Ranges, delays, plan balance.

## 6. Defaults picked (change any of these)
- Ranges: follow 18m, cover fire and fall back 30m, chat 25m.
- While #1 is dead the plan stays as it is. Nobody takes over.
- Cover fire does not slow or shake the enemy by magic. It works because bots under fire take cover.

## 7. Stage 6: advance (yellow lines)
Every plan has two stages. Stage 1 is the formation (white line ending in the job symbol). Stage 2 is a **yellow line** from that symbol toward the enemy base. The goal is not to capture the base: get as close as possible, take the cover around where the enemy spawns, and hold it.

**Leash.** Soldiers stay near their post (the end of the white line, later the yellow line). Gun about 12m, wall 10m, reticle 8m (stays in its building), shield 15m. Fighting, cover and short trips to help happen inside the leash. Only follow, fall back or regroup take a soldier past it. Bots also skip route points they can already walk straight past (at most one leg ahead).

**Groups.** Gun + wall are a pair. Any extra gun or shield joins a pair as a trio (a shield may instead partner with a gun), 50/50. Trios work like pairs: whoever is in front hops while the others cover. The same rules work for every plan, including Hold the Line, which advances like the others (it will mostly fail because the team is spread out).

**Gates (who may advance when).**
1. The gun may not leave formation until its wall is in position. Then they leapfrog: gun hops (about 15-20m, to the next cover) while the wall fires cover, then the wall hops while the gun covers. This reuses the "cover me" system from stage 4.
2. The reticle may not advance until the pair has started advancing. It moves to the next building closer to the enemy, with a window that sees the pair's next hops.
3. The shield may not advance until the reticle has moved up.
4. A gate times out after about 15s if its holder is dead, so a plan never stalls.
5. A yellow line ends at the soldier's final post and they stay there unless they fall back.

**Partner dies.** The survivor falls back to its formation mark, further if needed, all the way to spawn. Pairs always work as a duo, so they usually meet at the formation or a little behind it.

**Map.** White line and symbol stay as they are. The yellow line starts at the symbol. The part ahead is bright and the part already passed fades. No text.

**Data.** Each route in `js/plays.js` gets a hand-written stage 2 line, per plan, with the German side turned 180 degrees plus tweaks. A check script confirms every yellow line is walkable, cuts no wall, ends near cover, and that reticle posts have line of sight to the pair's hops.

**Win condition** stays at 50 kills for now.

**Build order.** (1) Leash and route-point skipping. (2) Yellow-line data and drawing, no behaviour yet. (3) Gun and wall leapfrog. (4) Reticle and shield gates, trios, fall back on partner death. (5) Simulation checks (how often a team reaches the enemy base area, deadlocks, covered hops vs uncovered) then tune.

**Status:** steps 1 and 2 built (leash, route-point skipping, yellow-line data in `ADV` and `advLine` in `js/plays.js`, drawn under the white lines on the map). Bots do not follow the yellow lines yet. Next: step 3, gun and wall leapfrog.
