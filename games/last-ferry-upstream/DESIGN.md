# Last Ferry Upstream: design

This gives away the whole story. It is here so that anybody can carry on from it.

**One line:** a ferryman's apprentice rows up and down time in one river valley, and finds that the man damming the river did it for her.

**What it owes the genre:** a small party, turns, skills that combine, ages to travel between, a light tone with something sad in it. **What is its own:** every name, place, person, plot, picture and tune. Do not add anything from another game.

## Pillars

1. **One place, four times.** The ground is the same in every age: the landing, the boulder, the hill. So a change shows, and means something, because you know what was there.
2. **You see it happen.** After each deed the wake runs downstream: the same spot in each later age, before and then after.
3. **A second thought is allowed.** The boat is called the *Second Thought*. Choices that matter to play can be made again by rowing back up.
4. **Nobody is wicked.** They are frightened of losing something.

## The ages

| | Called | When | The town | Light and sound |
| --- | --- | --- | --- | --- |
| Reed | Reedfoot | 2,000 years up | stilt huts | stuck in one golden afternoon; then ordinary days |
| Bell | Osselminster | 800 years up | timber houses under an abbey | autumn; a bell that never stops |
| Mill | Osselby Mills | home | brick, gaslight, soot | brown air; then clean |
| Quiet | what is left | 300 years down | ruins in ash | no music at all; then green |
| Sea | Osselmouth | 1,000 years down | whitewashed houses, a harbour, a museum | spray and gulls; the same tune, let out as far as it goes |

Each of the first four ages has the same five places: town, hill, wood, fen, gorge. The Sea Age has its own (below). One tune, "Little boat", is arranged for each age.

## Story

**Teal**, 19, was found in the reeds at five and brought up by the ferrywoman **Marl**. The Ossel is drying up, and people are stopping, mid-step. On the last ferry Marl gives her a letter from a postman who has not been born, and is stopped herself. Teal rows *up*.

1. **The bell that never stopped (Bell).** With **Hild Brazier**, a bellfounder, she brings Wat Mason his keystone (bridge), goes round by Hermit's Leap, and lets the Ringer stop after eighty years. A chip of an older stone falls out of the bell. Prior Severin: a grey man came out of the river and asked them to ring.
2. **The long afternoon (Reed).** Reedfoot has had the same afternoon for two thousand years. Only **Oru**, the tally-keeper, has counted. **Esk**, the ferryman, raised the ninth stone so that his daughter **Ibb** would never have the tomorrow he promised her. They break it. Night comes, and a storm, and Ibb goes round the bend in her reed boat. Esk walks up the river and becomes the Weirkeeper. A tree is planted for Ibb: oak, willow or apple.
3. **The Quiet.** Nobody is at the post office, because nobody has written. Teal goes home and writes. **Ambrose Quill** has been waiting. In the foot of the great weir they meet the Weirkeeper, and learn that breaking the dam drowns the town.
4. **The Iron Weir (Mill).** Eight hundred years earlier, the Prior lets the Long Drain be dug. Then Crake's engine, and the dam. The river comes home. Marl wakes, and tells Teal what she was holding when she was found. Teal is Ibb.
5. **The headwater.** Esk will not believe her. After the fight he cannot put the river down, and everybody she has helped comes to take an end.

**The last choice** is on the jetty, that night. *Catch her*: Ibb grows up at Reedfoot, and there never was a Teal. *Let her go*: she gets where she got. *Sing to her* (needs the song written down): Esk hears words only his daughter could know, and comes downstream with her.

## The sea (optional)

Opens once the Iron Weir is broken. The river reaches the sea for the first time in the story, and brings a thousand years of lost property with it, all on one afternoon. It has filled the lighthouse and is calling out at night: "Does anybody want this?"

- **Osselmouth**: Sula Finch keeps the light (there has always been a J in the family). Old Mudge keeps a book of fish. Jory is king of the boulder. **The museum** gets everything wrong, by the kettle.
- **The Long Strand**, then **the Drowned Light**: tide wheels. In, the rafts float; out, the culverts drain. `tests/places.test.ts` walks every state of it, so that nobody can be shut in.
- **Everything Let Go** is the other end of the last boss, *Everything Held Back*. Esk could not let go of anything; this is everything anybody did. It is not wicked. It wants to be somebody's.
- At the bottom of the heap is a knotted cord, from **Mara**, Ibb's mother, who went to see where the river goes and sent word: "It is very big. Come and see." It never arrived, which is why Esk says *tomorrow*. Oda reads it, and people begin to tie answers. If you have it, Esk hears it before the last battle.

## Small occupations

**Fishing** (`fish.ts`): 21 things, by age, depth and what has been done. `Cast` is the rules with no drawing. A small golden pike lives in the Reed Age. Put him back and he turns up in every later one, larger each time.

**The hollow** (`hollow.ts`): one thing at a time. One age later it is useful, two and it is for throwing or sharing, three and it is a keepsake, or a fight with a soup. Look upstream of when you filled it and it is empty: you have not put it in yet.

**Drift** (`fight.ts`): cider, lantern, bottle, weed, log, on the river of turns. Whoever lands next after one gets it. Some foes throw them in.

## Cause and effect

`src/game/deeds.ts` has the list and the words. A place is built from the flags (`build(id, flags)` in `places.ts`), so any combination can be drawn.

| Done in | Deed | Comes out as |
| --- | --- | --- |
| Bell | keystone | bridge in Bell and Mill, an arch in Quiet. Opens the wood |
| Bell | the Ringer stops | Great Maud is a flower-pot in Mill |
| Reed | the day ends | a shrine and Reed Boat Day |
| Reed | the tree | oak, willow or apple in every later age; each opens a letter |
| Mill | the letter | Ambrose, a light, a kettle |
| Bell | Long Drain | barley and barges; the dam can be broken safely |
| Mill | the dam broken | Mill is clean, Quiet is green and has people |
| Bell | willow tonic (letter) | a street, a forge, the best hammer |
| Mill | Oak Meeting (letter) | a statue; no steam or spiders in the mill |
| Quiet | apple pips (letter) | an orchard |
| Reed | Tam's heron (letter) | herons in every age |
| Bell | Ibb's song (letter) | children skip to it; the third ending |
| Mill | Juno's lamps (letter) | lights in Mill, Quiet and the damworks |
| Bell | Tibb's cat (letter) | the same torn ear on every cat in Osselby, for ever |
| Mill | Kit learns to read (letter) | a school; a diary in chalk in Quiet |
| Reed | a small golden pike put back | an inn sign, a society, and Old Gold |
| Reed | Mara's cord (letter) | cords at Reedfoot, and along the harbour wall |

Each letter delivered takes 6% off the last battle, up to 45%. So does lighting the lighthouse.

There is a bank, too: put 100 pence in the almoner's bucket and collect 800 at home.

## Rules

**Turns.** Everybody has a time until they act: 1000 / speed after an ordinary act, less or more for quick or slow ones. A push adds to it (bosses take 55%). A foe that winds something up loses it if it is pushed by 34 or more in all.

**Damage** depends on power or wit, weapon and guard. Weak spots do 1.45 and push by 14, firm ones 0.55. A clean press does 1.25, a good guard 0.62. A press right on the moment is Perfect: 1.35, and 0.5. The number shown when aiming is before that and a spread of 5% each way.

**Joint acts.** One for each pair, when the next on the river after you is a friend, plus *The Whole River* once a battle.

**Between battles** everybody gets a quarter of their health back. Losing costs nothing but the try.

**Balance target,** on Steady with kept states from a natural run: somebody who never presses in time wins the bosses more often than not; somebody who does wins nearly always. `bout.mjs` measures it. Spate is for people who use the river.

## Look and tech

The picture is 270 pixels high and as wide as the screen asks. Words are drawn over it at full sharpness. People, creatures and props are lit shapes with few tones, dithering and a dark outline; ground is painted for the whole place at once, so nothing repeats. TypeScript and Vite, plain 2D canvas, no WebGL.
