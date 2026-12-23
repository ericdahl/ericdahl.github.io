# Last Ferry Upstream

A time-travel RPG in the style of the 16-bit ones, made for the browser. There is one river valley and four ages of it, and a ferry that rows between them. What you do upstream comes out downstream: bring a mason his keystone and your own home town turns out to have had a bridge for eight hundred years, which is awkward, because you run the ferry.

It is three to four hours, start to finish, with three endings and a good deal to find off the path. The story, people, places, pictures and music are all its own. Everything is made in code: there are no picture, model or sound files. `DESIGN.md` has the story, the rules and the whole table of causes and effects (it gives everything away).

## Playing

| | Keyboard | Mouse or touch | Pad |
| --- | --- | --- | --- |
| Walk | arrows or WASD | click or tap a place, or hold and steer | stick or d-pad |
| Speak, look, choose | Enter, Space or Z | tap the thing | A |
| Back | Esc or X | right click, or tap outside | B |
| Menu | C, M or Tab | the corner button | Y or Start |
| Hurry | hold Shift or F | | X |

**Battles.** The strip along the top is a river, and it is time. Whoever floats down to the landing acts, and then goes back upstream. Push a foe upstream and it waits longer. Push it far enough while it is winding up to something, and it loses it. Two friends next to each other on the river, with no foe between, can act together. When a ring closes on somebody, press as it shuts to hit harder or be hit softer. Settings can turn that off.

Things come down the river as well: a lantern, a barrel, a log. Whoever lands next after one gets it, friend or foe, so it is worth looking at who that will be.

**Fishing.** There is a rod on every landing. Press to stop the hook at a depth, wait for a proper bite, hold to reel in, and let go when it runs. What there is to catch depends on when you are, and on what you have done.

**The hollow under the boulder.** The boulder is by the landing in every age. Put something ordinary in the hollow, row downstream, and see what it has turned into.

**The wake.** The menu keeps a chart of what you did and what became of it. Some choices can be made again: row back up and choose differently.

**Saving.** The game keeps your place by itself every time you go somewhere, in this browser. There are three slots besides. Saves from older versions still open.

**Three difficulties,** which can be changed at any time: Gentle, Steady and Spate. Settings also has a brisker pace, for people who have places to be.

## Working on it

```sh
npm install
npm run dev        # http://localhost:5213
npm test           # places, battles, balance, fishing, the hollow, old saves, music
npm run build
```

- `src/art`: the drawing kit. Lit shapes painted on to small pixel buffers: people, portraits, creatures, props, ground and battle scenes.
- `src/world`: the map of each place in each age, as a function of what has been done (`places.ts`, and `sea.ts` for the fifth age).
- `src/game`: walking about, battles (`fight.ts` is the rules with no drawing, `battle.ts` the screen), menus, fishing (`fish.ts`), the hollow (`hollow.ts`), what lives in the scenery (`life.ts`), and the story (`story.ts`, `sea.ts`, `deeds.ts`).
- `src/audio`: the tunes and the little band that plays them.

`tools/shots` plays the real game in Node and takes pictures of it. Run `npm install` in there first.

```sh
node walk.mjs 1            # the whole story, with pictures. Also: walk.mjs 0 <difficulty 0-2> <"Catch"|"Let her"|"Sing">
FROM=ninth node walk.mjs   # the same, from a kept state
node bout.mjs hour:flood   # odds of winning a battle, from a kept state
node edges.mjs             # quitting mid-scene, losing, loading, choosing again
node boot.mjs              # the page's own start-up, with pretend keys, mouse, touch and sound card
node turn.mjs              # turning the phone or resizing on the title, in the opening and in a fight
node maps.mjs quiet:town dam=1,lamps=1    # a picture of any place, in any state
```

`walk.mjs` with `SHOTS=<folder>/out/r0` keeps the states that `edges.mjs`, `tour.mjs` and `bout.mjs` start from.

## Status

- [x] Four ages of five places, a fifth age by the sea, and fourteen indoor and underground places
- [x] The whole story, nine optional letters, three endings, and choosing again afterwards
- [x] Battles, joint acts, things that float down the river, four people with six skills each, 33 kinds of foe
- [x] Twenty-one things to catch, twenty things the hollow gives back, and a notebook to keep them in
- [x] Weather, wind, smoke, birds, ducks, footprints, faces that move when they talk
- [x] Music, sound, keyboard, mouse, touch, pad, saves
- [x] Plays through from start to finish by itself on Gentle and Steady. On Spate the last battles are hard enough that the plain robot player does not always win them
- [ ] Played by a person, and rebalanced on what they find
- [ ] Heard by a person
- [ ] Tried on real phones, and with a real pad
