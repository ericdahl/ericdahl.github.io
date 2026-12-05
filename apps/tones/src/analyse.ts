// One recording, start to finish: frames → cleaned contour → syllables → scores.
import { clean, resample, segment, utterance, voicedIn } from './contour';
import { targets, type Target, type Tone } from './pinyin';
import { learnedRange, provisionalRange, toLevel, type Range, type VoiceData } from './range';
import { hint, N, scoreSyllable, weight, type SyllableScore } from './score';
import type { PitchFrame } from './yin';

export interface SyllableResult extends SyllableScore {
  target: Target;
  /** resampled, trimmed levels used for scoring; empty if the syllable wasn't heard */
  levels: number[];
  /** every voiced point of the syllable, as [seconds from its start, level] */
  trace: [number, number][];
}

export type Analysis =
  | { ok: false; reason: string }
  | {
      ok: true;
      score: number;
      syllables: SyllableResult[];
      /** voiced MIDI pitches, for learning the range */
      pitches: number[];
      range: Range;
      calibrated: boolean;
      hint: string;
    };

export function analyse(frames: PitchFrame[], tones: Tone[], voice: VoiceData): Analysis {
  const points = clean(frames);
  const span = utterance(points);
  if (!span) return { ok: false, reason: 'No voice heard. Hold the button while you speak, close to the microphone.' };
  const [s, e] = span;
  const pitches = points
    .slice(s, e)
    .filter((p) => !Number.isNaN(p.m))
    .map((p) => p.m);
  if (pitches.length < 8) return { ok: false, reason: 'That was too short to hear a tone. Try again, a little slower.' };

  const learned = learnedRange(voice);
  const range = learned ?? provisionalRange(pitches);
  const calibrated = learned !== null;
  const tgts = targets(tones);
  // Phrases bend each tone more, so absolute height counts for less there.
  const levelWeight = calibrated ? (tones.length > 2 ? 0.25 : 0.45) : 0.1;
  const parts = segment(
    points,
    s,
    e,
    tgts.map((t) => weight(t.shape)),
  );

  const syllables: SyllableResult[] = tgts.map((target, i) => {
    const voiced = voicedIn(points, parts[i]);
    const mids = resample(voiced, N);
    if (!mids) return { target, levels: [], trace: [], score: 0, heard: target.said, best: '' };
    const levels = mids.map((m) => toLevel(m, range));
    const t0 = points[parts[i][0]].t;
    const trace = voiced.map((p) => [p.t - t0, toLevel(p.m, range)] as [number, number]);
    return { target, levels, trace, ...scoreSyllable(levels, target, levelWeight) };
  });
  const heard = syllables.filter((x) => x.levels.length);
  if (!heard.length || (tones.length <= 2 && heard.length < tones.length)) {
    return {
      ok: false,
      reason: tones.length > 1 ? `Heard only part of it. Say all ${tones.length} syllables while holding the button.` : 'That was too short to hear a tone. Try again.',
    };
  }
  const score = Math.round(syllables.reduce((a, x) => a + x.score, 0) / syllables.length);
  const weakest = heard.reduce((a, b) => (b.score < a.score ? b : a));
  return { ok: true, score, syllables, pitches, range, calibrated, hint: weakest.score >= 85 ? 'That matches the target shape.' : hint(weakest.levels, weakest.target, calibrated) };
}
