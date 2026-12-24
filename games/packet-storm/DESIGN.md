# How Packet Storm works

## Shape

- `src/data` is the game in tables: towers, traffic, maps and waves, upgrades.
- `src/sim` is the rules. No drawing, no clock, no sound. One step is a thirtieth of a second. A shift is a plain object that can be written out and read back in the middle of a wave and goes on exactly the same (there is a test for that). What happens is put on a list, `S.ev`, that the page turns into pictures and sound.
- `src/draw` draws. The ground is drawn once and kept; traffic is kept as small pictures; the rest is drawn fresh. `type.js` is the lettering, made of bent cable. `ui.js` lists each frame what can be touched, so tests can find and tap any button by name.
- `src/app.js` is the screens and the thumb. `src/main.js` is the only file that knows about a browser.
- `src/audio.js` works out every sound and tune from sums.

The menus are drawn on the same canvas as the game, so `tools/look.js` can picture every screen without a browser.

## Waves

A wave is written as `'tls 1 + syn 2, jumbo 1'`: groups after a comma come later, groups joined by + come together, and the numbers are shares. Each map says how many points a wave has and how tough traffic is (`pts`, `grow`, `power` in `levels.js`), so a map is made harder or easier with one number. Endless and daily shifts make up their own mix, at the same strength on every map.

## Balance

- Each copy of a tower costs 16% more than the last.
- Towers can be sold for everything within five seconds, and for three quarters after.
- Armour takes a fixed bite out of each hit, disguises need a nose, seals grow back, worms copy, retries come back once, amplifiers grow with distance, zero-days hardly notice hits until enough have landed to learn the signature.
- `tools/gift.js` is the fairest measure of a tower: at wave five the robot is handed one, for equal money, and the difference in uptime at the end is what it was worth.

## Real things behind the jokes

A null route really does drop the visitors as well. Caches serve people before they reach the server. Health checks keep a tower from being locked or cut off. Retries without backoff really are how small outages become big ones. The thundering herd is what happens when a popular thing expires from the cache.
