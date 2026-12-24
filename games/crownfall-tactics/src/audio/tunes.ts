/**
 * The score. Everything here was written for this game.
 * A part is a string of notes, "pitch:beats", with bars marked by | for the reader's sake.
 * Chords are written by name and spelt out by the band.
 */
export type Inst = 'lute' | 'flute' | 'strings' | 'horn' | 'bass' | 'choir' | 'bell' | 'harp' | 'fiddle' | 'pulse' | 'drum' | 'snare' | 'shake' | 'tom' | 'clang';
export interface Part { inst: Inst; vol: number; pan?: number; notes?: string; chords?: string; /** Beats and chord steps: "0 1 2 1" plays the chord as a pattern, one step each `every` beats. */ arp?: string; every?: number; oct?: number; beat?: string; short?: number }
export interface Tune { bpm: number; bar: number; loop: boolean; parts: Part[]; wet?: number; /** More to play before it comes round again. */ then?: Part[] }

// The penny's tune: up a fourth, up a third, and down again by step.
const PENNY = 'a4:2 d5:1 | f5:1.5 e5:.5 d5:1 | e5:2 c5:1 | g4:3 | d5:2 bb4:1 | c5:1.5 bb4:.5 a4:1 | bb4:1 a4:1 g4:1 | a4:3 | a4:2 d5:1 | f5:1.5 g5:.5 a5:1 | g5:2 e5:1 | d5:1.5 c5:.5 bb4:1 | d5:1 c5:1 bb4:1 | a4:1 c#5:1 e5:1 | d5:3 | d5:3';
const PENNY_CH = 'Dm:6 C:6 Bb:3 F:3 Gm:3 A:3 Dm:3 F:3 C:3 Gm:3 Bb:3 A:3 Dm:6';
const rep = (s: string, n: number) => Array.from({ length: n }, () => s).join(' ');

const BAT = 'Bb:4 C:4 Am:4 Dm:4 Gm:4 Am:4 Bb:4 A:4 Bb:4 C:4 F:4 Dm:4 Gm:4 Bb:4 A:8';
const RIDE = 'Eb:12 F:12 Gm:12 Dm:12 Eb:12 Cm:12 Ab:12 D:12';
const RIDE_T = 'g4:3 bb4:3 | eb5:4 d5:2 | c5:3 a4:3 | c5:4 f5:2 | d5:3 bb4:3 | g4:6 | a4:3 d5:3 | f5:6 | eb5:3 g5:3 | bb5:4 g5:2 | g5:3 eb5:3 | c5:4 eb5:2 | c5:3 eb5:3 | ab5:4 g5:2 | f#5:3 d5:3 | a5:6';
const DOOM = 'Fm:8 Cm:8 Db:8 G:8 Fm:8 Ab:8 Db:4 Fm:4 G:8';

export const TUNES: Record<string, Tune> = {
  title: {
    bpm: 88, bar: 3, loop: true, wet: 0.4, parts: [
      { inst: 'harp', vol: 0.5, pan: -0.3, chords: `${PENNY_CH} ${PENNY_CH}`, arp: '0 2 4 5 4 2', every: 0.5, oct: 3 },
      { inst: 'flute', vol: 0.5, pan: 0.15, notes: `${PENNY} r:48` },
      { inst: 'horn', vol: 0.42, pan: 0.2, notes: `r:48 ${PENNY.replace(/([a-g]b?#?)5/g, '$14').replace(/([a-g]b?#?)4:(\S+)/g, '$14:$2')}` },
      { inst: 'fiddle', vol: 0.26, pan: -0.2, notes: `r:48 f5:3 | a5:3 | g5:3 | e5:3 | f5:3 | a5:3 | g5:3 | e5:3 | f5:3 | c6:3 | g5:3 | bb5:3 | f5:3 | e5:3 | f5:3 | d5:3` },
      { inst: 'strings', vol: 0.3, chords: `${PENNY_CH} ${PENNY_CH}`, oct: 3 },
      { inst: 'bass', vol: 0.4, chords: `${PENNY_CH} ${PENNY_CH}`, arp: '0', every: 3, oct: 2 },
    ],
  },
  map: {
    bpm: 106, bar: 4, loop: true, wet: 0.22, parts: [
      { inst: 'lute', vol: 0.4, pan: -0.25, chords: 'G:8 F:4 C:4 G:4 Em:4 Am:2 D:2 G:4 Em:4 C:4 G:4 D:4 Em:4 C:4 Am:4 D:4', arp: '0 2 3 2 4 3 2 3', every: 0.5, oct: 3 },
      { inst: 'flute', vol: 0.42, pan: 0.2, notes: 'd4:.5 g4:.5 a4:.5 b4:.5 d5:1 b4:1 | a4:.5 g4:.5 a4:1 g4:1 r:1 | c5:.5 a4:.5 f4:.5 a4:.5 c5:1 d5:1 | e5:1 d5:.5 c5:.5 g4:2 | b4:1 d5:.5 b4:.5 g4:1 d4:1 | e4:.5 g4:.5 b4:1 a4:.5 g4:.5 e4:1 | a4:1 c5:1 b4:.5 a4:.5 f#4:1 | g4:3 r:1 | b4:1.5 a4:.5 g4:1 e4:1 | c5:1.5 b4:.5 a4:1 g4:1 | b4:1 d5:1 g5:1 d5:1 | f#5:1 e5:.5 d5:.5 a4:2 | e5:1.5 d5:.5 b4:1 g4:1 | e5:1 d5:.5 c5:.5 g4:1 c5:1 | a4:1 b4:1 c5:1 e5:1 | d5:3 r:1' },
      { inst: 'bass', vol: 0.42, chords: 'G:8 F:4 C:4 G:4 Em:4 Am:2 D:2 G:4 Em:4 C:4 G:4 D:4 Em:4 C:4 Am:4 D:4', arp: '0 2', every: 1, oct: 2, short: 0.7 },
      { inst: 'shake', vol: 0.16, pan: 0.4, beat: rep('.x.x.xxx', 32) }, { inst: 'drum', vol: 0.24, beat: rep('x...x...', 32) },
      { inst: 'strings', vol: 0.16, chords: 'r:32 Em:4 C:4 G:4 D:4 Em:4 C:4 Am:4 D:4', oct: 3 },
    ],
  },
  camp: {
    bpm: 70, bar: 4, loop: true, wet: 0.35, parts: [
      { inst: 'lute', vol: 0.46, pan: -0.15, chords: rep('Am:4 F:4 C:4 G:4 Am:4 F:4 E:4 Am:4', 2), arp: '0 2 3 4 3 2 3 2', every: 0.5, oct: 3 },
      { inst: 'flute', vol: 0.34, pan: 0.25, notes: 'e4:1 a4:1 c5:1.5 b4:.5 | a4:2 c5:1 a4:1 | g4:1.5 a4:.5 g4:1 e4:1 | d4:3 r:1 | e4:1 a4:1 c5:1 d5:1 | e5:1.5 d5:.5 c5:1 a4:1 | b4:1.5 a4:.5 g#4:1 b4:1 | a4:3 r:1 r:32' },
      { inst: 'fiddle', vol: 0.2, pan: 0.1, notes: 'r:32 c5:2 e5:2 | f5:3 e5:1 | e5:2 c5:2 | b4:3 d5:1 | c5:2 e5:2 | a5:3 g5:1 | g#5:2 e5:2 | a4:4' },
      { inst: 'bass', vol: 0.3, chords: rep('Am:4 F:4 C:4 G:4 Am:4 F:4 E:4 Am:4', 2), arp: '0', every: 4, oct: 2 },
    ],
  },
  town: {
    bpm: 330, bar: 6, loop: true, wet: 0.2, parts: [
      { inst: 'fiddle', vol: 0.32, pan: 0.2, notes: 'd5:2 a4:1 f#4:1 a4:1 d5:1 | e5:1 d5:1 b4:1 a4:3 | b4:2 g4:1 d5:1 b4:1 g4:1 | a4:1 f#4:1 e4:1 e4:3 | d5:2 a4:1 f#4:1 a4:1 d5:1 | e5:1 f#5:1 g5:1 f#5:2 d5:1 | c5:1 b4:1 a4:1 g4:1 a4:1 e4:1 | f#4:1 d4:2 d4:3 | f#5:2 d5:1 a5:2 f#5:1 | g5:1 f#5:1 e5:1 d5:3 | b4:1 c5:1 d5:1 e5:1 d5:1 b4:1 | a4:1 b4:1 a4:1 f#4:3 | f#5:2 d5:1 a5:2 f#5:1 | g5:1 f#5:1 e5:1 d5:2 b4:1 | c5:1 b4:1 a4:1 g4:1 e4:1 c5:1 | a4:1 f#4:1 e4:1 d4:3' },
      { inst: 'lute', vol: 0.36, pan: -0.3, chords: 'D:12 G:6 A:6 D:12 C:6 D:6 D:12 G:6 D:6 D:6 G:6 C:6 D:6', arp: '0 3 4', every: 1, oct: 3, short: 0.8 },
      { inst: 'bass', vol: 0.4, chords: 'D:12 G:6 A:6 D:12 C:6 D:6 D:12 G:6 D:6 D:6 G:6 C:6 D:6', arp: '0 2', every: 3, oct: 2, short: 0.5 },
      { inst: 'drum', vol: 0.26, beat: rep('x.....x.x...', 16) }, { inst: 'shake', vol: 0.13, pan: 0.4, beat: rep('..x.x...x.xx', 16) },
    ],
  },
  calm: {
    bpm: 76, bar: 4, loop: true, wet: 0.4, parts: [
      { inst: 'harp', vol: 0.42, pan: -0.2, chords: 'F:4 C:4 Dm:4 Bb:4 F:4 C:4 Gm:4 C:4 Dm:4 Am:4 Bb:4 F:4 Gm:4 Dm:4 Bb:4 C:4', arp: '0 2 4 5 6 5 4 2', every: 0.5, oct: 3 },
      { inst: 'strings', vol: 0.18, chords: 'F:4 C:4 Dm:4 Bb:4 F:4 C:4 Gm:4 C:4 Dm:4 Am:4 Bb:4 F:4 Gm:4 Dm:4 Bb:4 C:4', oct: 3 },
      { inst: 'flute', vol: 0.26, pan: 0.2, notes: 'r:32 a4:2 f4:1 a4:1 | c5:3 r:1 | d5:1.5 c5:.5 bb4:2 | a4:3 r:1 | bb4:1 a4:1 g4:1 bb4:1 | a4:2 f4:2 | g4:1 a4:1 bb4:1 d5:1 | c5:3 r:1' },
    ],
  },
  tense: {
    bpm: 92, bar: 4, loop: true, wet: 0.35, parts: [
      { inst: 'pulse', vol: 0.3, pan: -0.15, notes: rep('d3:.5 d3:.5 a3:.5 d3:.5 bb3:.5 d3:.5 a3:.5 g3:.5', 4) + ' ' + rep('d3:.5 d3:.5 a3:.5 d3:.5 eb3:.5 d3:.5 c3:.5 d3:.5', 2) + ' ' + rep('g2:.5 g2:.5 d3:.5 g2:.5 bb2:.5 g2:.5 d3:.5 c3:.5', 1) + ' ' + rep('a2:.5 a2:.5 e3:.5 a2:.5 f3:.5 a2:.5 e3:.5 c#3:.5', 1) },
      { inst: 'strings', vol: 0.26, notes: 'd4:8 | eb4:6 d4:2 | bb3:4 c4:4 | c#4:4 d4:4' }, { inst: 'strings', vol: 0.2, pan: 0.3, notes: 'a3:8 | g3:6 a3:2 | g3:4 g3:4 | a3:4 a3:4' },
      { inst: 'drum', vol: 0.3, beat: rep('x......x........', 8) }, { inst: 'clang', vol: 0.1, pan: 0.5, beat: rep('........x.......', 8) },
      { inst: 'fiddle', vol: 0.16, pan: 0.3, notes: 'r:16 a5:3 bb5:1 | a5:4 | g5:2 f5:2 | e5:4' },
    ],
    then: [
      { inst: 'pulse', vol: 0.24, pan: -0.15, chords: 'Bb:8 Gm:8 Eb:8 A:8', arp: '0 0 2 0 3 0 2 1', every: 0.5, oct: 2, short: 0.6 }, { inst: 'strings', vol: 0.24, chords: 'Bb:8 Gm:8 Eb:8 A:8', oct: 3 },
      { inst: 'fiddle', vol: 0.2, pan: 0.3, notes: 'd5:4 | f5:3 d5:1 | bb4:4 | g4:2 bb4:2 | g5:4 | eb5:2 d5:2 | c#5:4 | e5:4' }, { inst: 'drum', vol: 0.3, beat: rep('x......x........', 8) },
    ],
  },
  sad: {
    bpm: 58, bar: 3, loop: true, wet: 0.5, parts: [
      { inst: 'harp', vol: 0.4, pan: -0.2, chords: PENNY_CH, arp: '0 4 5', every: 1, oct: 3 },
      { inst: 'fiddle', vol: 0.3, pan: 0.15, notes: PENNY }, { inst: 'strings', vol: 0.22, chords: PENNY_CH, oct: 3 },
    ],
  },
  vigil: {
    bpm: 56, bar: 4, loop: true, wet: 0.65, parts: [
      { inst: 'choir', vol: 0.32, pan: -0.25, notes: 'e4:4 | f4:2 g4:2 | f4:3 e4:1 | d4:4 | e4:4 | g4:2 a4:2 | g4:2 f4:2 | e4:4' }, { inst: 'choir', vol: 0.28, pan: 0.25, notes: 'b3:4 | c4:2 d4:2 | c4:3 b3:1 | a3:4 | b3:4 | d4:2 e4:2 | d4:2 c4:2 | b3:4' },
      { inst: 'choir', vol: 0.26, notes: 'e3:16 | c3:4 d3:4 g3:4 e3:4' }, { inst: 'bell', vol: 0.22, pan: 0.35, notes: 'e5:4 r:4 b4:4 r:4 e5:4 r:4 f5:4 e5:4' }, { inst: 'drum', vol: 0.18, beat: rep('x...............', 8) },
    ],
  },
  battle: {
    bpm: 138, bar: 4, loop: true, wet: 0.2, parts: [
      { inst: 'pulse', vol: 0.32, pan: -0.25, chords: 'Dm:8 C:4 Dm:4 Dm:8 Bb:4 A:4 Dm:4 F:4 C:4 Gm:4 Bb:4 C:4 Dm:8 Gm:4 Dm:4 Bb:4 F:4 Gm:4 Dm:4 A:8', arp: '0 0 2 0 3 2 0 2', every: 0.5, oct: 3, short: 0.6 },
      { inst: 'horn', vol: 0.4, pan: 0.15, notes: 'r:16 | a3:1.5 d4:.5 d4:2 | f4:1.5 e4:.5 d4:2 | f4:1 d4:1 bb3:1 d4:1 | c#4:2 e4:2 | a4:1.5 d5:.5 d5:2 | f5:1.5 e5:.5 c5:2 | e5:1 d5:.5 c5:.5 g4:2 | bb4:1 a4:1 g4:1 bb4:1 | d5:1.5 c5:.5 bb4:1 f4:1 | e4:1 g4:1 c5:1 e5:1 | d5:3 a4:1 | d5:4 | r:32' },
      { inst: 'fiddle', vol: 0.28, pan: 0.3, notes: 'r:64 | bb5:1 a5:.5 g5:.5 d5:1 g5:1 | f5:1 e5:.5 d5:.5 a4:2 | d5:1 f5:1 bb5:1 a5:.5 g5:.5 | a5:2 f5:1 c5:1 | bb4:.5 d5:.5 g5:1 f5:1 d5:1 | a5:1.5 f5:.5 d5:2 | c#5:1 e5:1 a5:1 g5:1 | e5:2 c#5:2' },
      { inst: 'strings', vol: 0.22, chords: 'Dm:8 C:4 Dm:4 Dm:8 Bb:4 A:4 Dm:4 F:4 C:4 Gm:4 Bb:4 C:4 Dm:8 Gm:4 Dm:4 Bb:4 F:4 Gm:4 Dm:4 A:8', oct: 3 },
      { inst: 'bass', vol: 0.5, chords: 'Dm:8 C:4 Dm:4 Dm:8 Bb:4 A:4 Dm:4 F:4 C:4 Gm:4 Bb:4 C:4 Dm:8 Gm:4 Dm:4 Bb:4 F:4 Gm:4 Dm:4 A:8', arp: '0 r 0 2', every: 0.5, oct: 2, short: 0.6 },
      { inst: 'drum', vol: 0.5, beat: rep('x...x.x.x...x...', 24) }, { inst: 'snare', vol: 0.2, pan: 0.1, beat: rep('....x.......x.xx', 24) }, { inst: 'shake', vol: 0.12, pan: 0.45, beat: rep('x.x.x.x.x.x.x.x.', 24) },
    ],
    then: [
      { inst: 'harp', vol: 0.36, pan: -0.25, chords: BAT, arp: '0 2 4 3 5 4 3 2', every: 0.5, oct: 3 }, { inst: 'strings', vol: 0.24, chords: BAT, oct: 3 },
      { inst: 'flute', vol: 0.36, pan: 0.2, notes: 'd5:2 f5:1 d5:1 | e5:2 g5:1 e5:1 | c5:3 a4:1 | d5:2 a4:2 | bb4:2 d5:1 g5:1 | e5:2 c5:2 | d5:1 f5:1 bb5:2 | a5:2 e5:1 c#5:1 | r:32' },
      { inst: 'horn', vol: 0.4, pan: 0.15, notes: 'r:32 | f4:1.5 d4:.5 f4:1 bb4:1 | g4:2 e4:1 c5:1 | a4:1.5 c5:.5 a4:2 | f4:1 e4:1 d4:2 | g4:1 bb4:1 d5:1 bb4:1 | f5:2 d5:2 | e5:3 c#5:1 | a4:4' },
      { inst: 'bass', vol: 0.48, chords: BAT, arp: '0 r r 0 2 r', every: 0.5, oct: 2, short: 0.8 },
      { inst: 'drum', vol: 0.42, beat: `${rep('x.......x.......', 8)} ${rep('x...x.x.x...x...', 8)}` }, { inst: 'snare', vol: 0.18, pan: 0.1, beat: `${rep('................', 8)} ${rep('....x.......x...', 7)} x.x.x.x.xxxxxxxx` }, { inst: 'shake', vol: 0.12, pan: 0.45, beat: rep('..x...x...x...x.', 16) },
    ],
  },
  battle2: {
    bpm: 372, bar: 6, loop: true, wet: 0.2, parts: [
      { inst: 'pulse', vol: 0.3, pan: -0.25, chords: 'Gm:12 Eb:6 F:6 Gm:12 Cm:6 D:6 Gm:12 Bb:6 F:6 Eb:6 F:6 Gm:6 D:6 Eb:12 Bb:12 Cm:12 D:12', arp: '0 2 3 0 2 3', every: 1, oct: 3, short: 0.6 },
      { inst: 'horn', vol: 0.36, pan: 0.15, notes: 'r:24 | g4:3 bb4:2 a4:1 | g4:3 d4:3 | eb4:2 f4:1 g4:3 | f#4:3 a4:3 | d5:3 g4:2 a4:1 | bb4:2 c5:1 d5:3 | f5:3 d5:2 bb4:1 | c5:3 a4:3 | bb4:2 a4:1 g4:3 | a4:2 bb4:1 c5:3 | bb4:2 a4:1 g4:2 bb4:1 | a4:3 f#4:3 | r:48' },
      { inst: 'fiddle', vol: 0.28, pan: 0.3, notes: 'r:96 | g5:3 eb5:2 g5:1 | bb5:3 g5:3 | f5:3 d5:2 f5:1 | bb5:2 a5:1 f5:3 | eb5:2 d5:1 c5:3 | g5:2 f5:1 eb5:3 | d5:2 eb5:1 d5:2 c5:1 | a4:3 d5:3' },
      { inst: 'strings', vol: 0.2, chords: 'Gm:12 Eb:6 F:6 Gm:12 Cm:6 D:6 Gm:12 Bb:6 F:6 Eb:6 F:6 Gm:6 D:6 Eb:12 Bb:12 Cm:12 D:12', oct: 3 },
      { inst: 'bass', vol: 0.5, chords: 'Gm:12 Eb:6 F:6 Gm:12 Cm:6 D:6 Gm:12 Bb:6 F:6 Eb:6 F:6 Gm:6 D:6 Eb:12 Bb:12 Cm:12 D:12', arp: '0 r 0 2 r 0', every: 1, oct: 2, short: 0.6 },
      { inst: 'drum', vol: 0.48, beat: rep('x.....x.x...', 24) }, { inst: 'tom', vol: 0.3, pan: -0.2, beat: rep('....x.....x.', 24) }, { inst: 'shake', vol: 0.12, pan: 0.45, beat: rep('x.x.x.x.x.x.', 24) },
    ],
    then: [
      { inst: 'lute', vol: 0.36, pan: -0.25, chords: `${RIDE} ${RIDE}`, arp: '0 2 3 4 3 2', every: 1, oct: 3 }, { inst: 'strings', vol: 0.22, chords: `${RIDE} ${RIDE}`, oct: 3 },
      { inst: 'flute', vol: 0.34, pan: 0.2, notes: `${RIDE_T} r:96` }, { inst: 'fiddle', vol: 0.3, pan: 0.25, notes: `r:96 ${RIDE_T}` },
      { inst: 'horn', vol: 0.32, pan: 0.1, notes: 'r:96 eb4:6 | g4:6 | f4:6 | a4:6 | g4:6 | bb4:6 | a4:6 | d5:3 a4:3 | bb4:6 | g4:6 | g4:6 | eb4:6 | eb4:6 | c5:6 | a4:6 | f#4:6' },
      { inst: 'bass', vol: 0.48, chords: `${RIDE} ${RIDE}`, arp: '0 r r 2 r 0', every: 1, oct: 2, short: 0.7 },
      { inst: 'drum', vol: 0.42, beat: `${rep('x.....x.....', 16)} ${rep('x.....x.x...', 16)}` }, { inst: 'tom', vol: 0.26, pan: -0.2, beat: `${rep('............', 16)} ${rep('....x.....x.', 16)}` }, { inst: 'shake', vol: 0.12, pan: 0.45, beat: rep('x.x.x.x.x.x.', 32) },
    ],
  },
  boss: {
    bpm: 150, bar: 4, loop: true, wet: 0.26, parts: [
      { inst: 'pulse', vol: 0.34, pan: -0.2, notes: rep(rep('c3:.5 c3:.5 g3:.5 c3:.5 ab3:.5 g3:.5 c3:.5 eb3:.5', 2) + ' ' + rep('ab2:.5 ab2:.5 eb3:.5 ab2:.5 f3:.5 eb3:.5 ab2:.5 c3:.5', 1) + ' ' + rep('g2:.5 g2:.5 d3:.5 g2:.5 eb3:.5 d3:.5 g2:.5 b2:.5', 1), 4) },
      { inst: 'choir', vol: 0.3, pan: 0.1, notes: 'r:16 | c4:4 | eb4:3 d4:1 | c4:4 | b3:4 | g4:4 | f4:2 eb4:2 | ab4:3 g4:1 | g4:4 | c5:4 | bb4:2 g4:2 | ab4:2 f4:2 | g4:2 b4:2' },
      { inst: 'horn', vol: 0.4, pan: 0.2, notes: 'r:32 | g3:1.5 c4:.5 c4:2 | eb4:1.5 d4:.5 c4:2 | eb4:1 f4:1 ab4:1 g4:1 | d4:2 g4:2 | c5:1.5 g4:.5 eb4:2 | g4:1.5 f4:.5 eb4:1 d4:1 | c4:1 eb4:1 ab4:1 c5:1 | b4:3 g4:1' },
      { inst: 'strings', vol: 0.22, chords: rep('Cm:8 Ab:4 G:4', 4), oct: 3 }, { inst: 'bass', vol: 0.5, chords: rep('Cm:8 Ab:4 G:4', 4), arp: '0', every: 1, oct: 2, short: 0.7 },
      { inst: 'drum', vol: 0.55, beat: rep('x..x..x.x..x..x.', 16) }, { inst: 'tom', vol: 0.34, pan: -0.25, beat: rep('......x.....x.xx', 16) }, { inst: 'snare', vol: 0.2, beat: rep('....x.......x...', 16) }, { inst: 'clang', vol: 0.12, pan: 0.4, beat: rep('x...............................', 8) },
    ],
    then: [
      { inst: 'pulse', vol: 0.28, pan: -0.2, chords: DOOM, arp: '0 0 3 0 2 0 1 0', every: 0.5, oct: 2, short: 0.6 }, { inst: 'strings', vol: 0.26, chords: DOOM, oct: 3 },
      { inst: 'choir', vol: 0.36, pan: 0.1, notes: 'ab4:4 | f4:2 ab4:2 | g4:4 | eb4:4 | ab4:3 f4:1 | db5:4 | b4:4 | d5:2 b4:2 | c5:3 ab4:1 | f5:4 | eb5:3 c5:1 | ab4:4 | f4:2 ab4:2 | c5:2 f5:2 | g5:4 | g5:2 d5:1 b4:1' },
      { inst: 'horn', vol: 0.34, pan: 0.2, notes: 'r:32 | f3:2 ab3:2 | c4:3 f4:1 | eb4:4 | c4:2 eb4:2 | db4:2 f4:2 | ab4:4 | g4:4 | d4:2 g4:2' }, { inst: 'bell', vol: 0.2, pan: 0.4, notes: 'f4:8 c5:8 db5:8 g4:8 f4:8 ab4:8 db5:4 f5:4 g5:8' },
      { inst: 'bass', vol: 0.5, chords: DOOM, arp: '0', every: 2, oct: 2 }, { inst: 'drum', vol: 0.52, beat: `${rep('x.......x.....x.', 8)} ${rep('x..x..x.x..x..x.', 8)}` }, { inst: 'tom', vol: 0.32, pan: -0.25, beat: `${rep('................', 7)} ....x.x.x.x.xxxx ${rep('......x.....x.xx', 8)}` },
    ],
  },
  final: {
    bpm: 144, bar: 3, loop: true, wet: 0.32, parts: [
      { inst: 'pulse', vol: 0.32, pan: -0.25, chords: `Dm:12 ${PENNY_CH} ${PENNY_CH} Dm:12`, arp: '0 2 3 2 4 2', every: 0.5, oct: 3, short: 0.6 },
      { inst: 'horn', vol: 0.42, pan: 0.15, notes: `r:12 ${PENNY} r:60` }, { inst: 'choir', vol: 0.36, notes: `r:60 ${PENNY} r:12` }, { inst: 'fiddle', vol: 0.26, pan: 0.3, notes: 'r:60 f5:1 a5:1 d6:1 | d6:2 a5:1 | g5:1 c6:1 e6:1 | e6:2 c6:1 | bb5:1 d6:1 f6:1 | c6:2 a5:1 | bb5:1 d6:1 g5:1 | a5:1 c#6:1 e6:1 | f6:2 d6:1 | c6:1 a5:1 f5:1 | e6:2 c6:1 | d6:2 bb5:1 | bb5:1 a5:1 g5:1 | a5:1 e5:1 c#6:1 | d6:3 | d6:3 | r:12' },
      { inst: 'strings', vol: 0.26, chords: `Dm:12 ${PENNY_CH} ${PENNY_CH} Dm:12`, oct: 3 }, { inst: 'bass', vol: 0.5, chords: `Dm:12 ${PENNY_CH} ${PENNY_CH} Dm:12`, arp: '0 2 0', every: 1, oct: 2, short: 0.7 },
      { inst: 'drum', vol: 0.55, beat: rep('x...x.x..x.x', 40) }, { inst: 'tom', vol: 0.3, pan: -0.2, beat: rep('..........xx', 40) }, { inst: 'snare', vol: 0.18, beat: rep('........x...', 40) }, { inst: 'bell', vol: 0.18, pan: 0.4, notes: rep('d5:3 r:9', 10) },
    ],
  },
  victory: {
    bpm: 116, bar: 4, loop: false, wet: 0.35, parts: [
      { inst: 'horn', vol: 0.46, notes: 'a4:.5 d5:.5 f#5:1 e5:.5 d5:.5 a4:1 | b4:.5 d5:.5 g5:1 f#5:1 e5:1 | d5:4' }, { inst: 'fiddle', vol: 0.3, pan: 0.2, notes: 'd5:1 a5:2 f#5:1 | g5:2 a5:1 c#6:1 | d6:4' },
      { inst: 'strings', vol: 0.32, chords: 'D:4 G:2 A:2 D:4', oct: 3 }, { inst: 'bass', vol: 0.46, chords: 'D:4 G:2 A:2 D:4', arp: '0', every: 1, oct: 2 }, { inst: 'drum', vol: 0.45, beat: 'x...x...x...x...x.x.x.x.x.x.xxxxx...............' }, { inst: 'snare', vol: 0.22, beat: '................x.x.x.x.x.x.xxxxx...............' },
    ],
  },
  defeat: { bpm: 60, bar: 4, loop: false, wet: 0.5, parts: [{ inst: 'strings', vol: 0.32, notes: 'd4:2 c4:2 | bb3:2 a3:2 | d3:4' }, { inst: 'fiddle', vol: 0.26, notes: 'a4:1.5 g4:.5 f4:2 | e4:1 d4:1 c#4:2 | d4:4' }, { inst: 'bell', vol: 0.24, notes: 'd4:4 r:4 d4:4' }, { inst: 'drum', vol: 0.3, beat: 'x...............................x...............' }] },
};

const NOTE: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export function midi(s: string): number {
  const m = /^([a-g])([b#]?)(\d)$/.exec(s);
  if (!m) throw new Error(`Not a note: ${s}`);
  return NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12;
}
function chord(s: string): number[] {
  const m = /^([A-G])([b#]?)(m?)$/.exec(s);
  if (!m) throw new Error(`Not a chord: ${s}`);
  const r = NOTE[m[1].toLowerCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return [r, r + (m[3] ? 3 : 4), r + 7];
}
export interface Hit { t: number; d: number; n: number; inst: Inst; v: number; pan: number }
/** Lay a tune out as a list of notes in time order. */
export function score(t: Tune): { hits: Hit[]; beats: number; ends: number[] } {
  const hits: Hit[] = [], ends: number[] = [];
  for (const p of t.parts) {
    let at = 0;
    const add = (n: number, d: number, v = 1) => hits.push({ t: at, d, n, inst: p.inst, v: p.vol * v, pan: p.pan ?? 0 });
    if (p.beat) { for (const c of p.beat.replace(/\s/g, '')) { if (c !== '.') add(0, 0.25, 0.86 + 0.14 * Number(at % 1 === 0)); at += 0.25; } if (t.bar === 6) for (const h of hits) if (h.inst === p.inst) { h.t *= 2; } if (t.bar === 6) at *= 2; } else if (p.notes) {
      for (const w of p.notes.split(/[\s|]+/).filter(Boolean)) { const [n, d] = w.split(':'); if (n !== 'r') add(midi(n), +d, at % t.bar === 0 ? 1 : 0.88); at += +d; }
    } else if (p.chords) {
      let lastTop = 0;
      const steps = p.arp?.split(' ');
      let k = 0;
      for (const w of p.chords.split(/\s+/).filter(Boolean)) {
        const [n, ds] = w.split(':'), d = +ds;
        if (n === 'r') { at += d; k = 0; continue; }
        const c = chord(n), base = ((p.oct ?? 3) + 1) * 12, t0 = at;
        if (!steps) { // Held: the inversion nearest to the last one
          const inv = [0, 1, 2].map((i) => c.map((q, j) => base + (q % 12) + (j < i ? 12 : 0) + (q >= 12 ? 0 : 0))).sort((a, b) => Math.abs(Math.max(...a) - (lastTop || base + 10)) - Math.abs(Math.max(...b) - (lastTop || base + 10)))[0];
          lastTop = Math.max(...inv); for (const q of inv) add(q, d, 0.6); at += d;
        } else {
          k = 0;
          const every = p.every ?? 0.5;
          while (at < t0 + d - 1e-6) { const s = steps[k++ % steps.length]; if (s !== 'r') { const i = +s; add(base + c[i % 3] + 12 * Math.floor(i / 3), every * (p.short ?? 1.6), k % 2 ? 1 : 0.8); } at += every; }
          at = t0 + d;
        }
      }
    }
    ends.push(at);
  }
  const beats = Math.max(...ends);
  if (t.then) {
    const b = score({ ...t, parts: t.then, then: undefined });
    for (const h of b.hits) hits.push({ ...h, t: h.t + beats });
    hits.sort((p, q) => p.t - q.t);
    return { hits, beats: beats + b.beats, ends: [...ends.map((e) => (e === beats ? beats + b.beats : e)), ...b.ends.map((e) => e + beats)] };
  }
  hits.sort((a, b) => a.t - b.t);
  return { hits, beats, ends };
}
