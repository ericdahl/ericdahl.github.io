# Crownfall Tactics: a mercenary's war

A turn-based tactics RPG that runs in the browser, built with [Three.js](https://threejs.org/). The old king has died without an heir, three houses are at war over his chair, and you captain a small mercenary company that ought to have asked who was paying. Eighteen story battles in four chapters, six bounties, wild fights, sixteen jobs to mix, and four ways for it to end.

Everything is made in code: the boards, figures, stained-glass portraits, map, music and sounds. There are no model, image or sound files. `DESIGN.md` has the rules, story and intent in full.

## Playing

| | Mouse | Touch | Keyboard |
| --- | --- | --- | --- |
| Pick, move, strike | click | tap to preview, tap again to commit | arrows, Enter |
| Take back a move, go back | right click | Back | Esc |
| Look around | drag | drag | |
| Zoom | wheel | pinch | |
| Turn the board | the turn buttons | twist two fingers, or the turn buttons | Q, E |
| Show where foes can strike | the eye button | the eye button | T |
| Hurry | the speed button | the speed button | hold F or Shift |
| Walk through the buttons | | | Tab, then Enter |

**A turn** is one move and one action, in either order. Quicker people act more often; the row of faces at the top is the order. Before you commit, a card shows the exact damage, the chance to hit and everyone who is caught in it.

**The ground matters.** Height adds to a blow and to a bow's reach. Backs cannot dodge. People can be shoved off things.

**When somebody falls** they have three of their own turns to be raised. After that a hired hand is gone for good. Named companions are only hurt, and sit out the next battle. If Wren goes, the battle is lost.

**Shoves.** Knock someone into deep water, molten metal or off an edge and the ground does the rest. The card says so before you commit.

**Red ground** is about to be a bad place to stand: a snow slide, the tide, a furnace. **Pale gold ground** is the job itself.

**Decisions.** Nine times or so, Wren has to settle something. It changes who turns up later, how some battles start, and what the epilogue says.

**By the fire.** At camp, people sometimes want a word. Those who have talked hit 10% harder side by side.

**Jobs.** Fighting earns job points. Spend them on skills, change job at camp, and carry a second job's skills with you.

**Saving.** The game keeps your place by itself, in the middle of a battle too, in this browser. There are three slots besides.

**Three difficulties:** Story (gentle, and nobody dies for good), Captain and Warlord.

## Working on it

```sh
npm install
npm run dev        # http://localhost:5211
npm test           # rules, every story script and board, every tune, and the whole story played both ways
npm run build
```

Add `?soft` to the address to draw without WebGL. The game does that by itself where WebGL is missing; it looks nearly the same and runs slower.

- `src/sim`: the rules. Plain data in, a list of events out, seeded dice. No drawing.
- `src/data`: jobs, abilities, items, people, boards and the story, which is written in a small script language (`src/data/story/script.ts`).
- `src/render`: boards, figures, effects and the picture-making (`stage.ts`), or the same on the processor (`soft.ts`).
- `src/ui`, `src/audio`, `src/game`: the interface, the band, and the screens that tie it together.

`tools/shots` plays the real game in Node and takes pictures of it. Run `npm install` in there first.

```sh
node tools/shots/full.mjs       # the whole story, with the AI playing your side
node tools/shots/sides.mjs      # bounties and wild fights
node tools/shots/endings.mjs    # all four endings
node tools/shots/keys.mjs       # keyboard only, with a reload in mid-battle
ODDS=16 node tools/shots/campaign.mjs captain 3    # how often the AI wins each battle
```

## Status

- [x] Rules, enemy AI, exact previews, taking back moves
- [x] 16 jobs, 7 personal jobs, about 130 abilities, gear in four tiers
- [x] 21 boards, 18 story battles with scenes, four endings, epilogue
- [x] Nine lasting choices, twelve fireside talks, moving hazards, five kinds of goal
- [x] World map, camp, shops, tavern, bounties, wild fights, saves
- [x] Music, sound, keyboard play, phone layout, drawing without WebGL
- [ ] Played through by a person from start to finish, and rebalanced on what they find
- [ ] Heard by a person: the score has been checked for levels and clipping only
- [ ] Tried on real phones

Balance target: with the AI playing both sides on Captain, your side should win about half the time in the hard battles and most of the time in the rest. A person should do a good deal better. On Story the AI wins nearly always.
