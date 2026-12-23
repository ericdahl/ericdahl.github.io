# Long Overdue

A light-hearted, single-player RPG for the browser with well-timed battles, drawn from a three-quarter view.

Wren Tally is the junior (temporary) under-librarian of the village of Margin. Five books are a hundred years overdue, and their stories have started leaking out into the world. With a very large date stamp, a moth who ate all the full stops, a loaf in armour, a dead detective and a retired lighthouse, Wren goes to get them back.

Everything here is original: story, cast, names, pictures, font, tunes and sounds. There are no libraries, no downloads and no build step. The pictures are ray-cast from little models when the page opens, and the music is worked out as it plays.

## Play

Serve the folder and open it (modules do not load from `file://`):

```
python3 -m http.server 8000   # then open http://localhost:8000
```

| | Keys | Touch | Pad |
|---|---|---|---|
| Walk | Arrows or WASD, or click where to go | Hold and slide on the left | Stick |
| Talk, open, stamp | Enter, E or Z | Stamp / Do | B or X |
| Hop | Space | Hop | A |
| Chat with the party | Q or T | … (when somebody has something to say) | Right shoulder |
| Satchel (menu) | M | = | Start |
| Back | X or Escape | Tap Back or x | Back |

In a fight, press as the ring closes on its target: when you hit, when a skill lands, and when a foe hits you. A perfect block takes no damage at all. Settings has wider windows (Gentle), narrower ones (Sharp), and one that presses for you.

The game keeps your place whenever you walk into a room, and three more places by hand.

## What is in it

- Six places and a village: the Lending House and Margin, the Simmer Fen, Gallowglass Hall, the Dry Sea, the Pop-Up Castle, the Long Goodnight and the Closed Stacks (30 rooms, 15 battle sets)
- Five heroes, three in a fight, each with their own skills, gear and ways of pressing
- Ten Duets: win three fights with the same friend, or chat on the road, and the two of you work out a move together
- 40 kinds of foe, 9 of them bosses with their own tricks, one of them hidden
- Eight favours to do for people, on the Jobs page of the satchel; one of them is a whole bedtime book
- A reading desk in the stacks that lets you have any boss again, harder, for ribbons
- 20 loose pages to find, prizes, a shelving game, a sheep-counting game, a shop on a snail, a card catalogue, an ending and credits
- Nearly forty things the party say to each other on the way, 20 tunes, and a sound for each place

## Status

- [x] Whole story playable, first page to credits, plus the hidden boss
- [x] Keys, mouse, touch and pads
- [x] Phone layouts, upright and sideways (checked in pictures only)
- [x] A script plays the whole game at several skill levels, with and without timing help, without getting stuck: story, bedtime book, every favour and every fight at the desk
- [x] Games kept by the first edition open and carry on
- [x] Title, opening and walking tried on the live page in a real browser
- [ ] Tried on a real phone
- [ ] Heard by a person: volume, mix, whether the tunes please
- [ ] Played by a person: difficulty, pace, jokes

## Checks and tools

```
npm test                          # rules, rooms, words, tunes, old saves, duets, and the page in a pretend browser
node tools/play.js 0.8 1          # a robot plays the story; skill 0..1, timing help 0..3, chapter
node tools/walkable.js            # what cannot be reached on foot
node tools/look.js /tmp/look DIR  # pictures of every screen at three sizes, from a play.js SAVE folder
node tools/tryroom.js             # a picture of a room
node tools/view.js out.png margin 14 11 save.json   # a picture of a room from a saved game
```

`SHOTS=folder` keeps pictures of a robot run and `SAVE=folder` a saved game at each chapter. [DESIGN.md](DESIGN.md) says how it all works, spoilers included.
