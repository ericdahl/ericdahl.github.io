# Crownfall Tactics: design

This settles what the game is, so any later session can carry on from it. Numbers live in `src/data`; this file explains the intent behind them. If the code and this file disagree, fix whichever is wrong.

**One line:** you captain a small mercenary company in a war over an empty throne, fight turn-based battles on height-mapped boards, and build your people out of interlocking jobs.

**What it owes the genre:** speed-driven turns, height, facing, charged spells, job points, mixing one job's skills into another, and hired hands who die for good. **What is its own:** every name, story, character, map, drawing, tune and word of text. Do not add names, characters, maps, art, music or phrases from another game.

## Pillars

1. **Every click is informed.** Before you commit you see the hit chance, damage, status odds, who else is caught, and where a charged spell lands in the turn order. A move can be taken back until you act.
2. **The ground matters.** Height, facing, cliffs, water and chokepoints decide fights more than levels do.
3. **People, not pieces.** Builds are personal. Hired hands can be lost for good, so you care.
4. **Follow the coin.** The plot is a mercenary's plot: who is paying, with what money, and why.

## Rules

**Time.** Every unit has a clock (CT). Each tick, clocks rise by Speed. At 100 a unit takes a turn: one move and one action, either order. Moving and acting costs 100, one of them costs 80, waiting costs 60. Charged spells sit on the same timeline.

**Height.** Heights are in half-tile steps. Jump is how many steps up a unit can climb per tile; it can drop two further than that. Attack damage changes 5% per step of height difference, up to +30% from above and -20% from below. Bows gain range from height. Falling more than 3 steps hurts: 8% of max HP per step past that.

**Facing.** Evasion applies in full from the front, half from the side, none from behind. Side hits do +10%, back hits +30%.

**Damage.** Physical: Attack x weapon power. Magic: Magic x spell power x Kindle. No random spread, so the preview is exact; the only dice are hit, crit (5%, x1.5 and knocks back a tile) and status odds.

**Nerve and Kindle.** Nerve is the percent chance a reaction fires. Kindle scales spells both given and received: factor (50 + caster)/100 x (50 + target)/100, so 50 and 50 is neutral.

**Going down.** At 0 HP a unit falls and has three of its own turns to be raised. After that a hired hand is gone, leaving a satchel (loot) or an ember (full heal). Named companions are carried off instead and miss the next battle. If Wren's count runs out, the battle is lost. On Story difficulty nobody is lost for good.

**Friendly fire** is on for area spells unless the ability says otherwise.

**Elements:** fire, frost, storm, stone, light, dark. Rain: storm x1.25, fire x0.75. A target standing in water takes storm x1.25.

**Shoves.** A shove into deep water does 30% of full health and slows, into molten metal 45% and burns, over an edge 35%. Leaders take half. A common foe who goes over an edge is gone for good; everybody else climbs back.

**Hazards** (`Hazard` in `src/sim/types.ts`) are part of the battle, so they are saved with it. Each is announced a round ahead and marked in red, and lands on both sides alike. The enemy AI steps out of the way too.

**Bonds.** Two people who have had their talk by the fire do 10% more when they stand side by side.

**Winning.** Each battle has an objective (rout, slay the leader, hold for N rounds, protect someone, reach a tile, see to several tiles, or wear someone down and talk to them) and a **contract clause**: an optional condition that pays extra marks, such as nobody falling or finishing by round 8.

## Jobs

Each unit has a job, that job's skill set, a second skill set from any job it has learned, and one reaction, support and movement passive each. Acting earns XP and job points (JP); the rest of the party earns a quarter of the JP in the same job.

| Job | Needs | Plays as |
| --- | --- | --- |
| Recruit | start | Shoves people off cliffs, throws stones, steadies friends |
| Apothecary | start | Uses items at range, the only healer who never misses or charges |
| Vanguard | Recruit 2 | Heavy armour and shield; breaks gear, speed and spirit |
| Ranger | Recruit 2 | Bow; slow aimed shots, pinning, height lover |
| Kindler | Apothecary 2 | Fire, frost and storm on an area, after a charge |
| Lampwright | Apothecary 2 | Heals, wards, raises the fallen |
| Pugilist | Vanguard 2 | Bare hands, ranged shockwave, self-sufficient healing |
| Cutpurse | Ranger 2 | Fast; steals marks, gear and time |
| Envoy | Recruit 3, Apothecary 2 | Talks: raises Nerve, breaks spirit, buys enemies over |
| Hourkeeper | Kindler 3 | Haste, slow, stop, short teleport |
| Hexer | Lampwright 3 | Blind, silence, sleep, root, drains |
| Lancer | Vanguard 3, Cutpurse 2 | Vaults out of reach and lands on people; reach of two |
| Waywarden | Pugilist 3 | Instant attacks from the ground underfoot |
| Skald | Envoy 3, Hourkeeper 2 | Songs that touch the whole side every beat |
| Invoker | Hourkeeper 3, Kindler 4 | Huge spells that spare friends |
| Duelist | Vanguard 4, Pugilist 4, Lancer 2 | Two blades, draws out spirit cuts |

Named companions have a personal job in place of Recruit: Wren *Captain*, Bastian *Old Guard*, Ilse *Poacher*, Osric *Apostate*, Wick *Lampchild*, Lucan *Blackblade*, Sable *Nightwarden*.

## Story

**Setting.** The kingdom of Carrow. Old King Oswin dies after forty-one years with no clear heir. By law, a throne empty for a year and a day passes in trust to the Vigil, the church that keeps the lamps. Nobody has read that law in two centuries, except the Vigil.

- **House Vessaly** (sea-blue and gold, a ship). Claims by blood. Duchess Ysolde, the king's niece: rich, quick, tired.
- **House Thornwald** (green and iron, a bramble). Claims by the sword. Duke Harrod, the king's marshal: honest and wrong.
- **House Morcant** (crimson and black, a tower). Claims by law. Lord Cassian, the king's chancellor, who holds a will nobody else has seen.
- **The Vigil** (white and ember, a lamp). First Keeper Ismene. It mints the coin that pays all three armies, always favouring whoever is losing, to keep the war even until the year runs out. Its Great Lamp burns on the dead, and it has been going out.

**The Bent Penny Company.** Twelve swords, a wagon and a good name. Captain Marrick founded it with a penny bent by the arrow it stopped.

- **Wren Talloway**, 20, she. Raised in the company's wagon. Counts things when she is afraid. Becomes captain because she is the only one everybody will listen to.
- **Bastian Orrow**, 54, he. Sergeant. Has buried four captains. Will not take the job.
- **Pim Sedge**, 17, he. Apothecary's runaway. Talks when nervous, which is always.
- **Ilse Fenn**, 26, she. Poacher from Thornwald's woods, wanted for a deer and for the forester who hanged her brother over it.
- **Osric Lull**, 41, he. Lamp-priest who counted the Vigil's coin for eleven years and then ran with the ledger.
- **Wick**, about 12 by the look of her, she. An acolyte who hears the people in the lamps.
- **Lucan Morcant**, 22, he. Younger son, a hostage the company is paid to take, better company than expected.
- **Sable**, 30s, she. The Vigil's knife. Does not know why she remembers a house she never lived in.
- **Jory Kessel**, 33, he. Captain of the Red Ledger, the rival company. Charming, always paid first.

**Chapters**

*One: The King Is Dead.* A toll job at Sallow Ford as the bells start. At Harrowgate market a quarrel with the Red Ledger covers a crossbow bolt meant for Marrick, who had asked where the pay came from. Wren takes the penny. The company signs with Vessaly, picks up a poacher at Fennick's Mill and a hunted priest on the Drowned Road, and helps take Castle Brackwater. In the captured pay chest: Vessaly's own coin, with a tiny lamp under the king's chin.

*Two: Three Banners.* They are sent over Kestrel Pass to seize Lucan Morcant. Osric's ledger leads to Saint Orla's, where the Vigil keeps Wick. At Merrow the Duchess admits she knows about the coin and cannot afford to mind; she sells the company to the Vigil. They get out through the old aqueduct. At Corrin Field all three armies meet, and every lamp on the field lights itself.

*Three: The Quiet Flame.* The Red Ledger comes to collect. Jory finds the same lamp on his own pay. Lucan goes home to Blackspire and finds his father lit from inside. They burn the mint at Candlewick. In Harrowgate the dead get up.

*Four: A Year and a Day.* Back to Sallow Ford, now in snow, to make three houses stand on one bank. Across the causeway to Hallowmere, down through the ossuary where Marrick is waiting, and up to the Great Lamp, where Ismene has put on the crown. Wren then decides what falls: the crown to one of three claimants, or into the sea.

**Choices.** `@choice` in a scene stores its answer in the save's `flags`; `@if`, `if:` on foes and cues, and `alt:` on a battle read it. The first answer is always the one older saves are taken to have given. They are: Hob Tanner (ford), the way into Brackwater, Ser Aldous (sold or sent home), what Wick hears, Jory (freed, hired or robbed), the silver at Candlewick, who stands beside the company at One Bank, who puts Marrick to rest, and the crown. Rule of thumb: mercy costs money now and brings somebody later.

**Tone.** Dry, humane, short lines. People are funny when frightened. No prophecy, no chosen one. The Vigil believes it is saving everyone.

### Battles

| # | Name | Board | Objective | Clause |
| --- | --- | --- | --- | --- |
| 1 | The Toll at Sallow Ford | river ford, plank bridge | rout | nobody falls |
| 2 | Harrowgate Market | town square at night, rooftops | rout | finish by round 9 |
| 3 | Fennick's Mill | terraced hill, windmill | rout, Ilse joins | keep Ilse standing |
| 4 | The Drowned Road | marsh causeway in fog | protect Osric | nobody falls |
| 5 | Brackwater Gate | castle stair and wall | slay Ser Aldous | take the pay chest |
| 6 | Kestrel Pass | snow switchback that slides | defeat Lucan | nobody falls |
| 7 | Saint Orla's | cloister | slay the Inquisitor | keep Wick from harm |
| 8 | Merrow Docks | wharf at night, rain | hold 6 rounds | fell Sable |
| 9 | The Old Aqueduct | narrow, very tall | get Wren out | open both chests |
| 10 | Corrin Field | open field, three armies | wear Duke Harrod down, then talk to him | nobody falls |
| 11 | Windbreak | ruined barn at dusk | defeat Jory | finish by round 10 |
| 12 | Blackspire | keep hall, red carpet | slay Lord Cassian | nobody falls |
| 13 | Candlewick Mint | foundry whose channels run over | put out four fires | finish by round 9 |
| 14 | The Bells of Harrowgate | the market again, burning | protect townsfolk | save all three |
| 15 | One Bank | Sallow Ford in snow | rout | nobody falls |
| 16 | The Causeway | sea road, the tide coming in | slay the Gate Captain | finish by round 9 |
| 17 | The Ossuary | crypt | put Marrick to rest | nobody falls |
| 18 | The Great Lamp | tower top, the lamp | slay Ismene, two phases | none |

Between story battles the company walks a drawn map, with towns (outfitter, tavern to hire) and wild places (repeatable skirmishes with beasts, brigands and strays). Six bounties open as the story moves, each a named foe on an old board, paying well and giving one keepsake that cannot be bought. After the ending the map stays open.

**Difficulty.** Story, Captain and Warlord change foes' level, health and power and what jobs pay; the tuning is in `DIFFS` in `src/game/company.ts`. Per-battle tuning is on each foe (`lv`, `hp`, `pw`). Foes on a guard order come out of it after round 14, so nothing stalls.

**The last battle.** Ismene falls at a third of her health, puts on the crown, and gets up as the Lamp Eternal with new skills and help from the lamp. When she falls again the lamp goes out, and the scene after it uses an unlit copy of the board.

**Saves.** One JSON object per slot under `crownfall.save.<slot>`, with a version number. `auto` is written on the map and at the start of each of the player's turns, with the whole battle inside.

## Look

**Living miniatures.** A 3D diorama drawn small and scaled up with hard pixels, with ink outlines and lit edges from the depth buffer, soft bloom and a colour grade per map. Units are low-poly figures with big heads and readable outfits per job, animated by their joints. Everything is built in code: geometry, textures, portraits and sound. No image, model or audio files.

**Stained glass.** Portraits are leaded-glass panes in the colours of the sitter's faction. Panels are dark ink with thin gilt rules. Titles in Grenze Gotisch, text in Alegreya and Alegreya Sans.

**Without a graphics card.** `soft.ts` draws the same scene on the processor: a z-buffer, a shadow map, textures, ink and grade. It is for browsers with WebGL off, and for checking the game where there is none.

**Behind the board** each sky has a painted horizon in three cut-out layers (hills, peaks, firs, a town with lit windows, the sea, arches, cloud), made in `src/render/vista.ts`. Cloud shadows cross open ground, low places hold mist, and the cut edge of the land fades into the air. Both ways of drawing do this, so a change to the final shader in `stage.ts` needs its twin in `soft.ts`.

**Weight.** Heavy blows stop time for a blink, push the camera in and bend the picture; big spells darken the world around them; the last blow of a battle falls in slow motion. The Screen shake setting turns the camera and bending parts off.

**Places have sounds** (`Band.ambience`), chosen from the sky and the ground by `placeSounds` in `src/game/board.ts`. Speakers babble at a pitch of their own (`pitchOf` in `src/ui/talk.ts`).

**Interface on a canvas.** The HUD is drawn on a 2D canvas over the scene, so the same frame can be rendered and checked in Node.

## Tech

TypeScript, Vite, Three.js. Layers, each only knowing those above it:

- `src/sim/`: rules, plain data, seeded randomness, no DOM and no Three.js. A battle is one JSON-safe object, so it can be saved mid-fight. Actions return a list of events.
- `src/data/`: jobs, abilities, items, maps, story, campaign.
- `src/render/`: turns a map and events into the 3D scene.
- `src/ui/`: immediate-mode canvas interface, portraits, screens.
- `src/audio/`: synthesised instruments, tunes as note strings, effects.
- `src/game/`: screens, battle flow, campaign, saves (versioned).

`tools/shots` renders real frames of the game in Node (headless WebGL2 plus a canvas library) and can click through it. It has its own `package.json`, because the site build should not install it.

## Status

See the checklist at the end of `README.md`.
