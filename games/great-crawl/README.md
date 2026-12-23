# Alex's Great Crawl

Alex falls asleep for his nap and dreams he is four centimeters tall. The house is a country now. A 3D adventure in the browser, built with [Three.js](https://threejs.org/): crawl through six rooms, climb the furniture, gather and craft, build a pillow fort, dodge the cat and the robot vacuum, and put the night-light back together before the long night.

Everything is made in code: the house, the animals, the rugs, the music and the sounds. There are no model, picture or sound files. `DESIGN.md` has the rules, the story and the intent.

## Playing

| | Keyboard and mouse | Gamepad | Touch |
| --- | --- | --- | --- |
| Crawl | W A S D or arrows | left stick | left thumb |
| Look around, zoom | mouse, wheel | right stick | drag on the right, pinch |
| Hop (hold to glide, once you have the cape) | Space | ✕ | Hop |
| Bonk, talk, use | E or left click | □ | Bonk |
| Scoot | Shift | L3 | push the stick all the way |
| Roll over | C | ○ | Roll |
| Peekaboo (hold) | Z or right click | L2 | Peek |
| Giggle | X | △ | Giggle |
| Toss, swap what you toss | F, Q | R2, L1 | the round button |
| Eat | H | D-pad down | Eat |
| Build: place, turn, choose, take down | B: click, R, wheel, Backspace | R1: □, ○, D-pad, △ | the pillow button |
| Bag, map, baby book | Tab, M, J | Share, D-pad up | the rattle button |
| Pause, photo mode, music off | Esc, P, N | Options | II |

Roll, peekaboo, climbing and the giggle are milestones: the story teaches them.

**The day.** Ten minutes long. Gus the robot vacuum does his rounds at 11 and 4, so get up off the floor. After dark, from the second night, dust bunnies come to the fort for your fluff. Nap in your nest to skip to morning.

**Trouble.** Nobody gets hurt. When it is all too much Alex has a good cry and wakes up in his nest, and leaves a bundle with some of his things where he was. In Cozy mode nothing upsets him at all.

**Saving** is automatic, in this browser. The hair, skin and outfit you pick are kept there too and go nowhere else.

**Sound and feel.** Every room has its own echo and its own small noises, everyone has a voice, and phones and gamepads buzz (Settings turns that off). On a phone, Settings and the title offer the whole screen where the browser allows it.

URL options for testing: `?quality=low`, `medium` or `high`, and `?month=12` for the living room tree (it is there every December).

## Working on it

```sh
npm install
npm run dev        # http://localhost:5212
npm test           # rules, sounds, and a test player that finishes the whole story
npm run build
```

- `src/sim`: the rules, with no drawing. `house.ts` lays out every room as a list of parts that are both drawn and bumped into. `game.ts` is Alex and the world, `beasts.ts` the bunnies, cat and vacuum, `fort.ts` building, `story.ts` the steps and the talking, `data.ts` recipes, pieces and milestones.
- `src/sim/extra.ts`: wishes, hide and seek, the grand tour, the lullaby, and what the card says. `npx vitest run --config tools/reach/vitest.config.ts` crawls everywhere with the real rules and lists what cannot be reached or left; run it after moving furniture.
- `src/render`: shapes, one felt-like material, fur, the rug, the figures, window light, and the macro lens. On the automatic setting `app.ts` makes the picture a little softer, then plainer, until the game runs smoothly.
- `src/ui`, `src/audio`, `src/controls.ts`, `src/app.ts`: menus, the music box, input, and what ties it together.
- `tests/bot.ts` and `tests/play.ts`: the test player. It presses the same buttons a person has.

`tools/shots` runs the real game in Node and takes pictures of it. Run `npm install` in there first.

```sh
node tools/shots/ui.mjs       # every menu (W, H and TOUCH=1 for phones)
node tools/shots/big.mjs      # the set pieces and the ending
node tools/shots/more.mjs     # ordinary moments around the house
node tools/shots/listen.mjs   # every sound, room and tune as WAV files, with how loud each one is
node tools/shots/boot.mjs     # the page's own start-up, with keys, mouse, gamepad and fingers
```

## Status

- [x] Six rooms, eight things to gather, ten recipes, eighteen fort pieces, ten milestones to grow
- [x] Story from the first crawl to the first step, with the long night and an ending
- [x] Marble the cat, Gus the vacuum, three kinds of dust bunny, Grandfather Dust, a bunny to tame
- [x] 24 odd socks, 8 outfits, 28 firsts, map, photo mode, riding Gus
- [x] Daily wishes, hide and seek, the grand tour, the lost lullaby
- [x] Music, sounds, saving, keyboard, mouse, gamepad and touch
- [ ] Played in a real browser with a graphics card, and on real phones
- [ ] Played by a person from start to finish, and rebalanced on what they find
- [ ] Heard by a person
