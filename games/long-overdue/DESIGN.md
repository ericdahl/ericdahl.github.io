# Long Overdue: design notes

Spoilers all the way down.

## The idea

Battles where *when* you press matters as much as *what* you choose, in a warm, silly world you can hop about in. The joke and the rule are the same thing: a librarian's tools are gentle, so Wren wins by being punctual.

Nothing is borrowed from another game's world. The kinship with other timed-hits RPGs is in the mechanics only.

## Story

Margin is a village at the edge of the page. Madam Colophon, head librarian and heron, is **abridged** in the first scene (cut down to Madam Colo, who speaks in very short sentences). Five books are a hundred years overdue, and their stories leak.

1. **The Simmer Fen** (a cookbook). Sir Percival Crumb, a loaf who took a vow, joins. The Grand Soufflé must not be allowed to rise.
2. **Gallowglass Hall** (a whodunnit). Inspector Marrow has been investigating a murder for a century without noticing whose. Three clues, one accusation. Mr Didditt did it.
3. **The Dry Sea** (a sea story whose sea was cut). Pull the tide in and out. Tilda, a lighthouse who retired, joins. The Kraken't has stage fright and can be talked to.
4. **The Pop-Up Castle** (a children's book). Pull tabs to fold rooms into new shapes. Concertina, a paper dragon, has a torn wing.
5. **The Closed Stacks.** The fifth book was never lost: it was shelved wrong. The Abridger is cutting every story down to one line. Behind him is **Volume One**, a book nobody ever read past page twelve. You do not beat it. You read it.

**The Long Goodnight** is a side book, open once the Dry Sea is done. It is due back tomorrow, but tomorrow never came: Dot keeps asking for one more, because after the last page the light goes out, and the Small Hours have eaten the morning. Hills made of quilt, sheep to count for Wink, a stair whose dark boards creak and wake everything, the dark under the bed (Tilda's lamp helps), and Gribble, who is frightened of the child. The way out is the borrowing card in the back of the book: everyone on it was read to the end, and everyone on it woke up.

After the credits the back door of the stacks holds the Terms & Conditions, which nobody has read either.

## Battles

- Turn order by speed, shown along the top. Three heroes, up to four foes.
- **Cues.** Every hit has a moment. Perfect is within 55 ms, good within 140 ms, scaled by the help setting (Gentle 1.7, Sharp 0.72) and by some bookmarks. Attacks: 1 / 1.35 / 1.7. Blocks: full / half / nothing.
- **Kinds of press:** tap, beats, hold and release, chain (ends when you miss), sweep, mash.
- **Streaks** add up to a fifth to damage; missing ends one.
- **Ink** is shared and pays for skills; plain hits earn it back.
- **The gauge** under the ink fills with good timing. Full, it buys a **Final Notice**: the whole party, eight beats, in time with the music.
- **Losing** costs nothing: try again with slightly tired foes, go back to the door, or stop. Foes weaken a little more with each try.
- **Levels** offer one of three things for the whole party: health, power and wit, or ink.

Each boss breaks one rule: the Soufflé rises until it boils over, and perfect hits let the air out; Mr Didditt shuffles himself among copies made of polish and mirrors; the Kraken't hides behind his tentacles; Concertina folds herself shut until a perfect hit pulls her tab; the Red Pen crosses out one of your commands each turn; the Abridger speeds up as he shortens; Volume One asks to be read; the Terms add clauses; the Small Hours strike one more each time until somebody hushes them, then put the light out and tap a rhythm to be tapped back.

**Duets** (`src/game/duets.js`) are ten small scenes, one for each pair, learned after three wins together. The friend's next turn comes a little later for it. **The reading desk** (`reread.js`) runs any beaten boss again a few levels up, for one to three ribbons.

Numbers live in `src/game/data.js` and `src/game/rules.js`.

## How the pictures work

No WebGL and no image files. `src/core/raster.js` holds models made of balls, tubes and boxes and casts rays at them from 30 degrees up, giving lit pixel sprites with a depth for every pixel. `src/world/room.js` draws each room once the same way, with sun shadows, soft corners, lamps and liquids, into a picture and a depth map. Each frame copies the room, then lays sprites over it, testing depth, so people walk properly behind things. A frame costs about a millisecond on a desktop processor; entering a room about a tenth of a second.

The view changes size so that one game pixel is always a whole number of screen pixels (`fit()` in `src/main.js`).

World axes: x runs to the lower right, y to the lower left, z up.

Behind each open room `src/world/backdrop.js` paints far-off things at three or four speeds into whatever sky is left, and little things into the air in front. Small animals are not in the room's list: they come out when you arrive and are never saved. The dark (`night()` in `gfx.js`) sinks everything away from a list of lights.

## How the sound works

Tunes are short text scores in `src/audio/tunes.js`. `synth.js` turns a bar into samples, in a worker where there is one, and `audio.js` queues them just ahead of time. Each place also has a few seconds of its own air (rain, waves, crickets) that loop underneath. Voices when people talk are little blips pitched per person.

## How scenes work

A scene is a generator: `yield` waits one frame. `src/game/story.js` reads like a script, with a stage hand `w` who can talk, walk people about, start fights, give things and set flags. Things in a room appear according to `when`, looked at again after every scene. `night.js` holds the bedtime book, `slips.js` the favours and `chat.js` what the party say on the road.

**A thing's place in its room's list is its name in people's saved games**, so new things only ever go on the end. Later rooms and additions to old ones are in `src/world/more.js`, and `tests/saves.test.js` checks that the first edition's numbers have not moved.

## Files

| | |
|---|---|
| `src/core` | Drawing, font, input, waiting |
| `src/art` | People, foes, props, ground |
| `src/world` | Rooms and battle sets |
| `src/game` | Walking, battles, bosses, story, menus |
| `src/audio` | Tunes and synth |
| `tools` | Robot player, pictures, reach checker |
| `tests` | What must stay true |

Saves are in the browser under `long-overdue:0` (your place), `:1` to `:3` (by hand) and `:opts`.
