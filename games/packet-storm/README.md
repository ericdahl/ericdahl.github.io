# Packet Storm

A tower defense for one thumb. Traffic comes down the cable to a small server; you decide what stands beside it. Firewalls, caches, load balancers, a rate limiter, a washing machine and a hound keep the bad packets out, while the visitors, who pay, have to get through.

It is made for a phone held upright, with rounds of about four to five minutes, and it also works sideways and on a computer. The networking is real, if you know it. If you don't, a firewall is a small castle on fire and that is enough.

Everything here is original: maps, people, pictures, lettering, tunes and sounds. There are no libraries, no downloads and no build step.

## Play

Serve the folder and open it (modules do not load from `file://`):

```
python3 -m http.server 8000   # then open http://localhost:8000
```

Tap a square to build on it, hold a tower to read about it, tap a tower to improve it, tap a locked one to free it. Keys: Tab moves between squares, 1 to 7 build, U upgrades, Space sends a wave, N and A use powers, F changes speed, P pauses.

The game keeps your place all the time. Leave in the middle of a wave and it is waiting, paused, when you come back.

## What is in it

- Sixteen shifts in the town of Little Latency, in four kinds of weather, each with somebody who needs help
- Seven towers, each with three levels and then a choice of two specialities; every copy costs a little more, so a mix pays
- Thirteen kinds of traffic besides the visitors, and four bosses. The last one was DNS
- Two powers: a null route, which takes everybody, and autoscale
- Three strengths of shift, endless overtime on any finished map, and a daily storm that is the same for everybody
- Stars to spend on lasting upgrades, and take back
- A runbook that says what each thing does here and what it is in real life
- An incident report after every shift, with a root cause and an action item that is actually useful

## Status

- [x] Every map can be won, and three stars can be had on every map, by a robot player that only does what a thumb can
- [x] No one kind of tower gets three stars on every late map
- [x] A script plays the first five shifts from the front door by taps alone
- [x] The first map played and won on the live page in a real browser, with a reload in the middle
- [x] Every page checked on eleven sizes of screen, from 320 x 454 up: nothing off the edge, nothing too small to tap or read
- [ ] Tried on a real phone
- [ ] Heard by a person: volume, mix, whether the tunes please
- [ ] Played by a person: difficulty, pace, jokes

## Checks and tools

```
npm test                       # rules, maps, taps, saves, page and sounds (about half a minute)
node tools/play.js 0.2 0.8     # the robot plays every map at these skills; SHIFT=storm, ONLY=firewall,limiter
tools/balance.sh               # the whole balance table
node tools/gift.js             # what one more tower of each kind is worth
node tools/look.js /tmp/look 390 664   # pictures of every screen at that size (needs @napi-rs/canvas, see tools/pic.js)
```

[DESIGN.md](DESIGN.md) says how it works.
