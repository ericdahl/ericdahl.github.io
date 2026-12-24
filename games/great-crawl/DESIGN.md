# Alex's Great Crawl: design

**In one line.** Alex falls asleep for his nap and dreams he is four centimeters tall. The house is a country now. Crawl across it, gather, craft, build a pillow fort, dodge the cat and the robot vacuum, and put the night-light back together before the long night.

**Why it should be fun.** Three things, in this order:
1. *Scale.* A sofa is a cliff, a rug is a meadow, a bath flood is a lake. The best moments are climbing something ordinary and looking down.
2. *A fort that is yours.* Everything you pick up turns into a tool or a piece of fort, and the fort earns its keep at night.
3. *Baby logic.* Your powers are baby milestones. Peekaboo makes you invisible (if you can't see them, they can't see you). A giggle is a shock wave. Rolling over is the dodge.

Nobody gets hurt. Alex has *calm* in place of health. When it runs out he has a good cry and wakes up in his nest.

## Rules
- 1 unit = 4 cm. Alex is 1.5 units high. The house is 340 by 290 units, six rooms: nursery, hall, living room, kitchen, bathroom (flooded), laundry.
- **Moving:** crawl, scoot (uses energy), hop, roll (from star 1), climb cloth (from star 2), glide with the bib cape (crafted), bounce on soft things.
- **Tummy** drains slowly. Fed: calm comes back by itself. Empty: it does not. It never does harm.
- **Things to gather:** fluff, strands, blocks, sticks, buttons, crumbs, sparks. No carry limit. They grow back each morning.
- **Tools:** rattle, snips, scoop, flinger, maraca, lantern, booties, bib cape; yarn balls and snack packs to use up.
- **Building:** 4-unit grid, storeys of 3.6. Walls sit on cell edges. A roof needs a wall or another roof to rest on. The nap nest is the heart of a fort: napping there heals, saves, and skips the night. Different pieces near the nest make it cozier, and cozier forts give more calm.
- **Day:** ten minutes. Dark from 20:30 to 6:00. From the second night, dust bunnies raid the fort for fluff. Lamps and walls hold them off.
- **Growing:** everything gives growth. Each level gives a sticker to spend on a milestone.
- **Modes:** Cozy (nothing takes calm, no raids) and Explorer.

## Who lives here
- **Moss**, a knitted turtle. Guide. Nobody respects a crawl like a turtle.
- **Flop**, a cloth rabbit. The dust bunnies are *no relation*.
- **Quartermaster Six**, an ant. Runs the kitchen and trades in crumbs.
- **Commodore Squeak**, a rubber duck. Your boat.
- **Marble**, the cat. Not wicked, only a cat. Stalks, wiggles, pounces. Yarn distracts her.
- **Gus**, the robot vacuum. Does his rounds at 11 and 4. Anything off the floor is safe. Boss of the laundry, then your ride.
- **Dust bunnies**, **big lops** and **fizzles** (static). **Grandfather Dust** comes on the long night.

## Story
The Night Star, Alex's night-light, has been knocked off its shelf and broken into five points.
1. *Nursery:* get up the drawers. Learn to gather, craft, build steps.
2. *Living room:* rescue Flop from under the sofa, then tug the point off sleeping Marble's collar while she stirs.
3. *Kitchen:* the ants will trade theirs for the Great Cookie on the table. Climb the cloth and shove it off.
4. *Bathroom:* sail the duck over the flood, climb the soap, pop the bubble.
5. *Laundry:* the star's glow clears the lint. Trick Gus into the sock piles, press his button.
6. *The long night:* set the star up in your fort and hold until morning. Then Alex wakes, stands, and takes a step.

## On the side
24 odd socks (they unlock outfits and hats), a baby book of *firsts*, a dust bunny you can tame, riding Gus, photo mode, a December tree.
- **Moss's wishes:** three small ones a day once there is a nest. Every sixth is a sticker, all three in a day is a present.
- **Hide and seek:** ask Flop, once he lives in the fort. He shouts a clue; the card says warm or cold.
- **Gus's grand tour:** ten lights once round the house, against the clock. Gold under 36 seconds.
- **The lost lullaby** (after the ending): see Moss. Six notes in high places, one a room, then play the tune back to Grandfather Dust, who is soft and bouncy now.

## Look and sound
Everything is made in code: no model, picture or sound files. Soft toy shapes, warm window light with dust in it, a rug that parts as you crawl, macro-lens blur on High. Daylight comes in at the windows, lies on the floor in panes and moves with the hour; polished floors shine, and Marble, the bunnies and Alex's sleepsuit have real fur on High. Music is a small music box that changes with the room and the hour, over each room's own quiet noises.

## Privacy
Alex is a first name and an invented character. Hair, skin and outfit are picked in the game and stay in the player's browser. Do not add real family details.

## Tech
Vite, TypeScript, Three.js. `src/sim` holds the rules (no drawing, fixed 60 steps a second, seeded). `src/render` draws it. `src/ui` is drawn on a 2D canvas so it can be checked in pictures without a browser. `tools/shots` runs the real game in Node and takes those pictures.

## Progress
See the checklist under Status in README.md.
