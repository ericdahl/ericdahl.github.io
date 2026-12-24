// The score. One small song, "Little boat", turns up in every age, dressed for the period.
// A part is a line of notes: name, octave, then :length in eighths. "-" is a rest, "+" stacks a chord.
export interface Part { i: string; v: number; n: string; pan?: number; o?: number; echo?: number }
export interface Tune { bpm: number; parts: Part[]; loop?: boolean; shift?: number; mode?: Record<string, number> }

const SONG_A = 'g4:2 a4:1 b4:2 d5:1 b4:3 g4:3 a4:2 b4:1 c5:2 a4:1 b4:6 g4:2 a4:1 b4:2 d5:1 e5:3 d5:3 c5:2 b4:1 a4:2 b4:1 g4:6';
const SONG_B = 'e5:3 d5:2 b4:1 c5:2 b4:1 a4:3 d5:3 c5:2 a4:1 b4:2 a4:1 g4:3 e5:2 f#5:1 g5:2 e5:1 d5:3 b4:3 c5:2 b4:1 a4:2 f#4:1 g4:6';
const ROOTS = ['g', 'e', 'a', 'g', 'g', 'c', 'd', 'g', 'c', 'a', 'd', 'g', 'c', 'g', 'd', 'g'];
const TRI: Record<string, [string, string, string]> = { g: ['g3', 'b3', 'd4'], e: ['e3', 'g3', 'b3'], a: ['a3', 'c4', 'e4'], c: ['c3', 'e3', 'g3'], d: ['d3', 'f#3', 'a3'] };
const each = (f: (t: [string, string, string], r: string, i: number) => string, r = ROOTS) => r.map((k, i) => f(TRI[k]!, k, i)).join(' ');
const harp = each(([a, b, c]) => `${a}:1 ${b} ${c} ${b.replace('3', '4').replace('4', b.endsWith('4') ? '4' : '4')} ${c} ${b}`);
const waltz = each(([a, b, c]) => `${a}:3 ${b}+${c}:3`);
const oom = each(([a, b, c]) => `${a}:1 ${b}+${c}:1 ${b}+${c}:1 ${a}:1 ${b}+${c}:1 ${b}+${c}:1`);
const pad = each(([a, b, c]) => `${a}+${b}+${c}:6`);
const bass = each(([a]) => `${a.replace('3', '2')}:3 ${a.replace('3', '2')}:3`);
const rep = (s: string, n: number) => Array(n).fill(s).join(' ');
const MINOR = { b: -1, e: -1 };

export const TUNES: Record<string, Tune> = {
  title: { bpm: 150, loop: true, parts: [{ i: 'flute', v: 0.5, n: `${rep('-:6', 8)} ${SONG_A} ${SONG_B}`, echo: 0.5 }, { i: 'harp', v: 0.4, n: `${harp.split(' ').slice(0, 48).join(' ')} ${harp}`, pan: -0.3, echo: 0.4 }, { i: 'strings', v: 0.3, n: `${rep('-:6', 8)} ${pad}`, pan: 0.2 }, { i: 'bass', v: 0.5, n: `${rep('-:6', 4)} ${rep('g2:6', 4)} ${bass}` }, { i: 'bell', v: 0.22, n: `${rep('-:6', 8)} ${rep('-:6', 7)} g5:6 ${rep('-:6', 7)} g5:6`, echo: 0.7 }] },
  reed: { bpm: 138, loop: true, parts: [{ i: 'reed', v: 0.46, n: `${SONG_A} ${rep('-:6', 8)} ${SONG_A} ${SONG_B}`, echo: 0.4 }, { i: 'flute', v: 0.32, n: `${rep('-:6', 8)} d5:3 b4:3 a4:3 g4:3 e4:6 g4:3 a4:3 b4:3 d5:3 e5:3 g5:3 d5:6 -:6 ${rep('-:6', 16)}`, pan: 0.4, echo: 0.6 }, { i: 'pluck', v: 0.4, n: `${harp.split(' ').slice(0, 96).join(' ')} ${harp}`, pan: -0.3 }, { i: 'drum', v: 0.5, n: rep('k:2 h:1 t:2 h:1', 32) }, { i: 'bass', v: 0.36, n: `${bass} ${bass}` }] },
  bell: { bpm: 126, loop: true, mode: { 'f#': 0 }, parts: [{ i: 'pluck', v: 0.5, n: `${SONG_A} ${SONG_B} ${rep('-:6', 8)} ${SONG_B}`, echo: 0.3 }, { i: 'organ', v: 0.24, n: `${pad} ${pad}`, pan: 0.2 }, { i: 'reed', v: 0.34, n: `${rep('-:6', 16)} d5:6 b4:3 c5:3 e5:6 d5:6 b4:3 a4:3 g4:3 a4:3 f#4:6 g4:6 ${rep('-:6', 8)}`, pan: -0.3, echo: 0.4 }, { i: 'bell', v: 0.24, n: `${rep('g5:6 -:6 -:6 d5:6', 8)}`, pan: 0.5, echo: 0.6 }, { i: 'bass', v: 0.4, n: `${bass} ${bass}` }, { i: 'drum', v: 0.32, n: rep('k:3 h:1 h:1 h:1', 32) }] },
  mill: { bpm: 168, loop: true, mode: MINOR, parts: [{ i: 'box', v: 0.42, n: `${SONG_A} ${SONG_A} ${SONG_B} ${rep('-:6', 8)}`, pan: 0.15 }, { i: 'accord', v: 0.26, n: `${oom} ${oom}`, pan: -0.25 }, { i: 'strings', v: 0.22, n: `${rep('-:6', 8)} d5:6 c5:6 b4:6 g4:6 a4:6 g4:6 f#4:6 g4:6 ${rep('-:6', 8)} g5:6 f5:6 e5:6 d5:6 c5:6 b4:6 a4:6 f#4:6`, pan: 0.3, echo: 0.3 }, { i: 'bass', v: 0.44, n: `${bass} ${bass}` }, { i: 'drum', v: 0.42, n: rep('k:1 c:1 c:1 s:1 c:1 c:1', 32) }] },
  quiet: { bpm: 84, loop: true, parts: [{ i: 'box', v: 0.3, n: `${rep('-:6', 3)} g5:2 a5:1 b5:3 -:6 ${rep('-:6', 4)} b5:3 g5:3 ${rep('-:6', 5)} a5:2 b5:1 c6:3 ${rep('-:6', 8)}`, echo: 0.9 }, { i: 'wind', v: 0.5, n: rep('g3:24', 6) }] },
  quietdeep: { bpm: 90, loop: true, mode: MINOR, parts: [{ i: 'strings', v: 0.26, n: rep('g2+d3:24 f2+c3:24 d#2+a#2:24 d2+a2:24', 1) }, { i: 'box', v: 0.26, n: '-:12 g5:3 d5:3 -:6 -:12 a5:3 c5:3 -:6 -:12 g5:3 a#4:3 -:6 -:12 f#5:3 d5:3 -:6', echo: 0.9 }, { i: 'drum', v: 0.4, n: rep('k:6 -:6 c:3 -:9', 4) }, { i: 'wind', v: 0.34, n: rep('g3:24', 4) }] },
  ambrose: { bpm: 120, loop: true, parts: [{ i: 'box', v: 0.36, n: `${SONG_A}`, echo: 0.5 }, { i: 'harp', v: 0.3, n: harp.split(' ').slice(0, 48).join(' '), pan: -0.3 }, { i: 'wind', v: 0.2, n: rep('g3:24', 2) }] },
  abbey: { bpm: 72, loop: true, parts: [{ i: 'organ', v: 0.3, n: pad, echo: 0.4 }, { i: 'choir', v: 0.3, n: 'g4:6 b4:6 c5:6 b4:6 d5:6 c5:6 a4:6 g4:6 e5:6 c5:6 d5:6 b4:6 e5:6 d5:6 a4:6 g4:6', echo: 0.6 }] },
  under: { bpm: 104, loop: true, mode: MINOR, parts: [{ i: 'pluck', v: 0.4, n: rep('g3:1 d4 g4 d4 a#3 d4 g3 d4 g4 d4 a#3 d4 f3 c4 f4 c4 a3 c4 f3 c4 f4 c4 a3 c4 d#3 a#3 d#4 a#3 g3 a#3 d#3 a#3 d#4 a#3 g3 a#3 d3 a3 d4 a3 f#3 a3 d3 a3 d4 a3 f#3 a3', 2), echo: 0.4 }, { i: 'reed', v: 0.3, n: `${rep('-:12', 4)} g4:9 a4:3 a#4:6 a4:3 f4:3 g4:12 f#4:12`, echo: 0.6 }, { i: 'bass', v: 0.5, n: rep('g2:12 f2:12 d#2:12 d2:12', 2) }, { i: 'drum', v: 0.3, n: rep('k:3 -:3 t:2 t:1 -:3', 8) }] },
  factory: { bpm: 176, loop: true, mode: MINOR, parts: [{ i: 'bass', v: 0.6, n: rep('g2:1 g2 g3 g2 g2 a#2 g2:1 g2 g3 g2 f2 f3 d#2:1 d#2 d#3 d#2 d#2 g2 d2:1 d2 d3 d2 f#2 a2', 6) }, { i: 'brass', v: 0.26, n: `${rep('-:12', 4)} g4:3 a#4:3 d5:6 c5:3 a4:3 a#4:6 g4:3 a#4:3 d#5:6 d5:9 -:3 ${rep('-:12', 0)}g4:3 a#4:3 d5:6 f5:3 d#5:3 d5:6 c5:3 a#4:3 a4:6 g4:12`, echo: 0.2 }, { i: 'drum', v: 0.6, n: rep('k:1 c:1 c:1 s:1 c:1 k:1', 24) }, { i: 'accord', v: 0.2, n: rep('-:1 g3+a#3+d4:1 g3+a#3+d4:1 -:1 g3+a#3+d4:1 g3+a#3+d4:1 -:1 f3+a3+c4:1 f3+a3+c4:1 -:1 f3+a3+c4:1 f3+a3+c4:1 -:1 d#3+g3+a#3:1 d#3+g3+a#3:1 -:1 d#3+g3+a#3:1 d#3+g3+a#3:1 -:1 d3+f#3+a3:1 d3+f#3+a3:1 -:1 d3+f#3+a3:1 d3+f#3+a3:1', 6), pan: 0.3 }] },
  weir: { bpm: 100, loop: true, parts: [{ i: 'choir', v: 0.28, n: 'g4+d5:12 a4+e5:12 f4+c5:12 g4+d5:12 e4+b4:12 c4+g4:12 d4+a4:12 d4+f#4:12', echo: 0.6 }, { i: 'harp', v: 0.4, n: 'g3:1 d4 g4 b4 g4 d4 g3 d4 g4 b4 g4 d4 a3 e4 a4 c5 a4 e4 a3 e4 a4 c5 a4 e4 f3 c4 f4 a4 f4 c4 f3 c4 f4 a4 f4 c4 g3 d4 g4 b4 g4 d4 g3 d4 g4 b4 g4 d4 e3 b3 e4 g4 e4 b3 e3 b3 e4 g4 e4 b3 c3 g3 c4 e4 c4 g3 c3 g3 c4 e4 c4 g3 d3 a3 d4 f#4 d4 a3 d3 a3 d4 f#4 d4 a3 d3 a3 d4 f#4 d4 a3 d3 a3 d4 f#4 a4 c5', echo: 0.5 }, { i: 'bass', v: 0.5, n: 'g2:12 a2:12 f2:12 g2:12 e2:12 c2:12 d2:12 d2:12' }, { i: 'bell', v: 0.2, n: 'd6:12 -:12 c6:12 -:12 b5:12 -:12 a5:6 g5:6 f#5:12', echo: 0.9 }] },
  river: { bpm: 132, loop: true, parts: [{ i: 'harp', v: 0.45, n: harp, echo: 0.5 }, { i: 'flute', v: 0.4, n: `${SONG_A} ${SONG_B}`, echo: 0.6 }, { i: 'strings', v: 0.2, n: pad }] },
  // the same tune again, let out as far as it will go
  sea: { bpm: 112, loop: true, parts: [{ i: 'accord', v: 0.3, n: `${SONG_A} ${rep('-:6', 8)} ${SONG_A} ${SONG_B}`, echo: 0.3 }, { i: 'flute', v: 0.36, n: `${rep('-:6', 8)} g5:3 f#5:3 e5:3 d5:3 e5:4 d5:1 b4:1 d5:6 c5:3 d5:3 e5:3 g5:3 f#5:4 e5:1 d5:1 g5:6 ${rep('-:6', 8)} b4:6 c5:6 a4:6 b4:6 g4:6 a4:6 d5:6 b4:6`, pan: 0.35, echo: 0.5 }, { i: 'harp', v: 0.32, n: `${harp.split(' ').slice(0, 96).join(' ')} ${harp}`, pan: -0.35, echo: 0.3 }, { i: 'strings', v: 0.2, n: `${pad} ${pad}` }, { i: 'bass', v: 0.42, n: `${bass} ${bass}` }, { i: 'drum', v: 0.3, n: rep('k:3 h:1 h:1 t:1', 32) }] },
  fishing: { bpm: 108, loop: true, parts: [{ i: 'pluck', v: 0.42, n: rep('g3:2 d4:1 b3:2 d4:1 c4:2 e4:1 d4:2 b3:1 a3:2 e4:1 c4:2 e4:1 d4:2 a4:1 f#4:2 d4:1', 4), echo: 0.3 }, { i: 'flute', v: 0.26, n: `${rep('-:6', 8)} b4:4 a4:1 g4:1 e4:6 c5:3 b4:3 a4:6 b4:4 d5:1 b4:1 g4:6 e4:3 f#4:3 g4:6`, pan: 0.3, echo: 0.6 }, { i: 'bass', v: 0.34, n: rep('g2:6 c3:3 g2:3 a2:6 d3:6', 4) }, { i: 'bell', v: 0.13, n: `${rep('-:6', 7)} d6:6 ${rep('-:6', 7)} g5:6`, echo: 0.9 }] },
  museum: { bpm: 96, loop: true, parts: [{ i: 'box', v: 0.34, n: `${SONG_B} ${SONG_A}`, echo: 0.4 }, { i: 'accord', v: 0.17, n: oom, pan: -0.25 }, { i: 'bass', v: 0.3, n: bass }] },
  storm: { bpm: 72, loop: true, mode: MINOR, parts: [{ i: 'strings', v: 0.34, n: 'g2+d3:12 d#2+a#2:12 c3+g3:12 d2+a2:12' }, { i: 'rain', v: 0.6, n: 'g3:24 g3:24' }, { i: 'flute', v: 0.24, n: '-:12 g4:2 a4:1 b4:3 -:6 -:12 b4:3 a4:3 g4:6', echo: 0.8 }] },
  sad: { bpm: 80, loop: true, mode: MINOR, parts: [{ i: 'flute', v: 0.4, n: SONG_A, echo: 0.7 }, { i: 'strings', v: 0.24, n: pad.split(' ').slice(0, 8).join(' ') }] },
  won: { bpm: 200, parts: [{ i: 'brass', v: 0.34, n: 'd4:1 g4 b4 d5:3 b4:1 d5 g5:6', echo: 0.4 }, { i: 'strings', v: 0.26, n: 'g3+b3+d4:5 c4+e4+g4:3 g3+b3+d4:6' }, { i: 'drum', v: 0.5, n: 's:1 s:1 s:1 k:3 s:1 s:1 k:6' }] },
  battle: { bpm: 316, loop: true, mode: MINOR, parts: [
    { i: 'bass', v: 0.62, n: `${rep('g2:2 g2:2 a#2:2 c3:2 d3:2 c3:2 a#2:2 f2:2', 2)} ${rep('d#2:2 d#2:2 g2:2 a#2:2 c3:2 a#2:2 g2:2 d#2:2', 1)} f2:2 f2:2 a2:2 c3:2 d2:2 d2:2 f#2:2 a2:2 ${rep('g2:2 g2:2 a#2:2 c3:2 d3:2 c3:2 a#2:2 f2:2', 2)} c2:2 c2:2 d#2:2 g2:2 c3:2 g2:2 d#2:2 c2:2 d2:2 d2:2 f#2:2 a2:2 d3:2 c3:2 a2:2 f#2:2` },
    { i: 'brass', v: 0.3, n: 'g4:3 a4:3 a#4:2 d5:6 c5:2 a#4:3 a4:3 g4:2 a4:8 g4:3 a#4:3 d#5:2 d5:4 c5:4 c5:3 a#4:3 a4:2 f#4:8 d5:3 c5:3 a#4:2 g5:6 f5:2 d#5:3 d5:3 c5:2 d5:8 d#5:3 d5:3 c5:2 a#4:4 c5:4 a4:3 a#4:3 c5:2 d5:8', echo: 0.25 },
    { i: 'strings', v: 0.22, n: 'g3+a#3+d4:16 g3+a#3+d4:16 g3+a#3+d#4:16 f3+a3+c4:8 f#3+a3+d4:8 g3+a#3+d4:16 g3+a#3+d4:16 g3+c4+d#4:16 f#3+a3+d4:16', pan: 0.3 },
    { i: 'pluck', v: 0.26, n: rep('g4:1 d4:1 a#4:1 d4:1 g4:1 d4:1 a#4:1 d4:1', 16), pan: -0.4 }, { i: 'drum', v: 0.62, n: rep('k:2 h:2 s:2 h:2 k:1 k:1 h:2 s:2 h:2', 8) }] },
  // for the ages downstream of home: quicker on its feet, and less sure of itself
  battle2: { bpm: 336, loop: true, mode: MINOR, parts: [
    { i: 'bass', v: 0.6, n: `${rep('g2:3 g2:3 g2:2 f2:3 f2:3 f2:2', 2)} ${rep('d#2:3 d#2:3 d#2:2 d2:3 d2:3 d2:2', 2)} ${rep('c2:3 c2:3 c2:2 g2:3 g2:3 g2:2', 2)} ${rep('d#2:3 d#2:3 d#2:2 d2:3 f#2:3 a2:2', 2)}` },
    { i: 'reed', v: 0.34, n: 'd5:3 c5:3 a#4:2 c5:6 a4:2 a#4:3 g4:3 a4:2 f4:8 g4:3 a#4:3 d#5:2 d5:6 a4:2 a#4:3 a4:3 g4:2 f#4:8 g4:3 d#5:3 c5:2 d5:6 a#4:2 g5:3 f5:3 d#5:2 d5:8 d#5:3 d5:3 c5:2 a4:4 f#4:4 g4:3 a#4:3 d#5:2 d5:8', echo: 0.3 },
    { i: 'strings', v: 0.24, n: rep('g3+a#3+d4:8 f3+a3+c4:8', 2) + ' ' + rep('d#3+g3+a#3:8 d3+f#3+a3:8', 2) + ' ' + rep('c3+d#3+g3:8 g3+a#3+d4:8', 2) + ' ' + rep('d#3+g3+a#3:8 d3+f#3+a3:8', 2), pan: 0.3 },
    { i: 'box', v: 0.2, n: `${rep('g5:1 d5 a#4 d5 g5 d5 a#4 d5 f5 c5 a4 c5 f5 c5 a4 c5', 2)} ${rep('d#5:1 a#4 g4 a#4 d#5 a#4 g4 a#4 d5 a4 f#4 a4 d5 a4 f#4 a4', 2)} ${rep('c5:1 g4 d#4 g4 c5 g4 d#4 g4 g5 d5 a#4 d5 g5 d5 a#4 d5', 2)} ${rep('d#5:1 a#4 g4 a#4 d#5 a#4 g4 a#4 d5 a4 f#4 a4 d5 a4 f#4 a4', 2)}`, pan: -0.4, echo: 0.2 },
    { i: 'drum', v: 0.6, n: rep('k:2 h:1 k:1 h:2 s:2 h:1 k:1 h:2 k:2 s:1 h:1', 8) }] },
  boss: { bpm: 340, loop: true, mode: MINOR, parts: [
    { i: 'bass', v: 0.66, n: `${rep('g2:1 g2 g2 g3 g2 g2 f3 g2', 4)} ${rep('d#2:1 d#2 d#2 d#3 d#2 d#2 d3 d#2', 2)} ${rep('d2:1 d2 d2 d3 d2 d2 c3 d2', 2)} ${rep('g2:1 g2 g2 g3 g2 g2 f3 g2', 2)} ${rep('c3:1 c3 c3 c4 c3 c3 a#3 c3', 2)} ${rep('g#2:1 g#2 g#2 g#3 g#2 g#2 g3 g#2', 2)} ${rep('d2:1 d2 d2 d3 d2 d2 f#3 d2', 2)}` },
    { i: 'organ', v: 0.3, n: 'g4:4 f4:2 g4:2 a#4:4 g4:4 d5:6 c5:2 a#4:8 d#5:4 d5:2 c5:2 a#4:4 c5:4 a4:6 a#4:2 f#4:8 g4:4 a#4:2 d5:2 g5:4 f5:4 d#5:6 d5:2 c5:8 c5:4 d#5:2 g5:2 g#5:4 g5:4 f#5:8 d5:4 c5:2 a4:2', echo: 0.3 },
    { i: 'brass', v: 0.24, n: `${rep('-:3 g3+a#3+d4:1 -:4', 4)} ${rep('-:3 d#3+g3+a#3:1 -:4', 2)} ${rep('-:3 d3+f#3+a3:1 -:4', 2)} ${rep('-:3 g3+a#3+d4:1 -:4', 2)} ${rep('-:3 c3+d#3+g3:1 -:4', 2)} ${rep('-:3 g#3+c4+d#4:1 -:4', 2)} ${rep('-:3 d3+f#3+a3:1 -:4', 2)}`, pan: 0.3 },
    { i: 'drum', v: 0.66, n: rep('k:1 h:1 k:1 h:1 s:1 h:1 h:1 k:1 k:1 h:1 h:1 k:1 s:1 h:1 s:1 h:1', 8) }] },
  final: { bpm: 330, loop: true, mode: MINOR, parts: [
    { i: 'bass', v: 0.62, n: `${rep('g2:3 g2:3 d3:3 g2:3', 2)} ${rep('d#2:3 d#2:3 a#2:3 d#2:3', 2)} ${rep('c2:3 c2:3 g2:3 c2:3', 2)} ${rep('d2:3 d2:3 a2:3 f#2:3', 2)}` },
    { i: 'choir', v: 0.3, n: 'g4+d5:24 g4+d#5:24 g4+c5:24 f#4+d5:24', echo: 0.4 }, { i: 'brass', v: 0.32, n: 'g4:4 a4:2 a#4:4 d5:2 a#4:6 g4:6 a4:4 a#4:2 c5:4 a4:2 a#4:12 g4:4 a4:2 a#4:4 d5:2 d#5:6 d5:6 c5:4 a#4:2 a4:4 a#4:2 f#4:12', echo: 0.3 },
    { i: 'harp', v: 0.3, n: `${rep('g3:1 d4 g4 a#4 g4 d4', 4)} ${rep('d#3:1 a#3 d#4 g4 d#4 a#3', 4)} ${rep('c3:1 g3 c4 d#4 c4 g3', 4)} ${rep('d3:1 a3 d4 f#4 d4 a3', 4)}`, pan: -0.3 }, { i: 'drum', v: 0.6, n: rep('k:2 h:1 h:2 h:1 s:2 h:1 k:2 h:1', 8) }] },
  ending: { bpm: 126, loop: true, parts: [{ i: 'flute', v: 0.42, n: `${SONG_A} ${rep('-:6', 16)} ${SONG_A}`, echo: 0.5 }, { i: 'strings', v: 0.34, n: `${rep('-:6', 8)} ${SONG_A} ${SONG_B} ${rep('-:6', 8)}`, echo: 0.3 }, { i: 'harp', v: 0.4, n: `${harp.split(' ').slice(0, 48).join(' ')} ${harp.split(' ').slice(0, 48).join(' ')} ${harp.split(' ').slice(48).join(' ')} ${harp.split(' ').slice(0, 48).join(' ')}`, pan: -0.3 }, { i: 'choir', v: 0.2, n: `${rep('-:6', 16)} ${pad.split(' ').slice(8).join(' ')} ${pad.split(' ').slice(0, 8).join(' ')}` }, { i: 'bass', v: 0.44, n: `${rep('-:6', 8)} ${bass.split(' ').slice(0, 16).join(' ')} ${bass.split(' ').slice(16).join(' ')} ${bass.split(' ').slice(0, 16).join(' ')}` }, { i: 'bell', v: 0.2, n: `${rep('-:6', 31)} g5:6`, echo: 0.8 }] },
};
void waltz;

const SEMI: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export interface Note { t: number; d: number; p: number[]; k?: string }
/** Turn a line of notes into times and pitches (midi numbers), in eighths. */
export function parse(s: string, mode: Record<string, number> = {}): { notes: Note[]; len: number } {
  const notes: Note[] = []; let t = 0, d = 1;
  for (const tok of s.trim().split(/\s+/)) {
    if (!tok) continue; const [body, len] = tok.split(':') as [string, string?]; if (len) d = Number(len);
    if (body !== '-') { if (/^[khstc]$/.test(body)) notes.push({ t, d, p: [], k: body }); else notes.push({ t, d, p: body.split('+').map((q) => { const m = /^([a-g])(#?)(\d)$/.exec(q); if (!m) throw new Error(`bad note ${q}`); const name = m[1]! + m[2]!; return 12 * (Number(m[3]) + 1) + SEMI[m[1]!]! + (m[2] ? 1 : 0) + (mode[name] ?? 0); }) }); }
    t += d;
  }
  return { notes, len: t };
}
