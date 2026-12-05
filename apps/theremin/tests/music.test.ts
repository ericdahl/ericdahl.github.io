import { describe, expect, it } from 'vitest';
import {
  centsOff,
  freqToMidi,
  heightFromY,
  makeLayout,
  midiToFreq,
  nearestNote,
  noteName,
  notePosition,
  pickNote,
  pitchRange,
  prefersFlats,
  scaleNotes,
  snapNote,
  unitToMidi,
  volumeCurve,
} from '../src/music';

describe('pitch and note names', () => {
  it('converts between MIDI notes and frequencies', () => {
    expect(midiToFreq(69)).toBe(440);
    expect(midiToFreq(81)).toBeCloseTo(880);
    expect(midiToFreq(60)).toBeCloseTo(261.626, 3);
    expect(freqToMidi(440)).toBe(69);
    expect(freqToMidi(midiToFreq(47.3))).toBeCloseTo(47.3);
  });

  it('names notes in scientific pitch notation', () => {
    expect(noteName(60)).toBe('C4');
    expect(noteName(69)).toBe('A4');
    expect(noteName(61)).toBe('C♯4');
    expect(noteName(61, true)).toBe('D♭4');
    expect(noteName(59)).toBe('B3');
    expect(noteName(21)).toBe('A0');
    expect(noteName(70.4, true)).toBe('B♭4');
    expect(noteName(70.6, true)).toBe('B4');
  });

  it('spells flat keys and minor-ish scales with flats', () => {
    expect(prefersFlats(0, 'major')).toBe(false); // C major
    expect(prefersFlats(5, 'major')).toBe(true); // F major
    expect(prefersFlats(7, 'major')).toBe(false); // G major
    expect(prefersFlats(0, 'blues')).toBe(true); // C blues: E♭, G♭, B♭
    expect(prefersFlats(9, 'minorPent')).toBe(false); // A minor pentatonic: no accidentals
    expect(prefersFlats(4, 'minorPent')).toBe(false); // E minor: F♯
  });

  it('measures cents from the nearest note', () => {
    expect(centsOff(69)).toBe(0);
    expect(centsOff(69.25)).toBe(25);
    expect(centsOff(68.6)).toBe(-40);
  });
});

describe('scales', () => {
  it('builds the range from the key and octave', () => {
    expect(pitchRange(0, 4, 1)).toEqual({ low: 60, high: 72 });
    expect(pitchRange(9, 3, 2)).toEqual({ low: 57, high: 81 });
  });

  it('lists the notes of each scale in range, ends included', () => {
    const c4 = pitchRange(0, 4, 1);
    expect(scaleNotes(0, 'major', c4)).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
    expect(scaleNotes(0, 'chromatic', c4)).toHaveLength(13);
    expect(scaleNotes(9, 'minorPent', pitchRange(9, 3, 1))).toEqual([57, 60, 62, 64, 67, 69]);
    expect(scaleNotes(0, 'blues', c4).map((m) => noteName(m, true))).toEqual(['C4', 'E♭4', 'F4', 'G♭4', 'G4', 'B♭4', 'C5']);
    // E major starts on E and has four sharps.
    expect(scaleNotes(4, 'major', pitchRange(4, 3, 1)).map((m) => noteName(m))).toEqual(['E3', 'F♯3', 'G♯3', 'A3', 'B3', 'C♯4', 'D♯4', 'E4']);
  });

  it('finds the nearest note', () => {
    const notes = [60, 62, 64, 65, 67];
    expect(nearestNote(60.9, notes)).toBe(60);
    expect(nearestNote(61, notes)).toBe(60); // tie goes down
    expect(nearestNote(61.1, notes)).toBe(62);
    expect(nearestNote(40, notes)).toBe(60);
    expect(nearestNote(90, notes)).toBe(67);
    expect(nearestNote(64.6, notes)).toBe(65);
  });

  it('holds the current note near a boundary (hysteresis)', () => {
    const notes = [60, 62, 64];
    expect(snapNote(61.2, notes, null)).toBe(62);
    expect(snapNote(61.2, notes, 60)).toBe(60); // within 0.3 past the midpoint: hold
    expect(snapNote(61.4, notes, 60)).toBe(62); // clearly past: move
    expect(snapNote(60.8, notes, 62)).toBe(62);
    expect(snapNote(60.6, notes, 62)).toBe(60);
    expect(snapNote(63.5, notes, 60)).toBe(64); // a jump goes straight to the nearest note
    expect(snapNote(61.2, notes, 61)).toBe(62); // a stale current note is ignored
  });
});

describe('positions', () => {
  it('maps hand height on screen to 0..1 with margins', () => {
    expect(heightFromY(0.5)).toBe(0.5);
    expect(heightFromY(0.1)).toBe(1);
    expect(heightFromY(0.9)).toBe(0);
    expect(heightFromY(0)).toBe(1);
    expect(heightFromY(1)).toBe(0);
    expect(heightFromY(0.3)).toBeCloseTo(0.75);
  });

  it('maps a position to a fractional note in continuous mode', () => {
    const range = pitchRange(9, 3, 2);
    expect(unitToMidi(0, range)).toBe(57);
    expect(unitToMidi(1, range)).toBe(81);
    expect(unitToMidi(0.5, range)).toBe(69);
    expect(unitToMidi(2, range)).toBe(81);
    const layout = makeLayout(9, 'continuous', 3, 2);
    expect(pickNote(layout, 0.52, null)).toBeCloseTo(69.48);
    expect(notePosition(layout, 12)).toBe(0.5);
  });

  it('gives snapped scale notes equal zones', () => {
    const layout = makeLayout(9, 'minorPent', 3, 1); // A3 C4 D4 E4 G4 A4
    expect(layout.notes).toHaveLength(6);
    expect(notePosition(layout, 0)).toBe(0);
    expect(notePosition(layout, 1)).toBeCloseTo(0.2);
    expect(notePosition(layout, 5)).toBe(1);
    expect(pickNote(layout, 0, null)).toBe(57);
    expect(pickNote(layout, 0.21, null)).toBe(60);
    expect(pickNote(layout, 0.5, null)).toBe(62); // f = 2.5: tie goes down to index 2
    expect(pickNote(layout, 1, null)).toBe(69);
    // Hysteresis in zone units: index 1 holds until f passes 1.5 + 0.18.
    expect(pickNote(layout, 0.33, 60)).toBe(60);
    expect(pickNote(layout, 0.34, 60)).toBe(62);
  });

  it('squares the volume curve', () => {
    expect(volumeCurve(0)).toBe(0);
    expect(volumeCurve(0.5)).toBe(0.25);
    expect(volumeCurve(1)).toBe(1);
    expect(volumeCurve(-1)).toBe(0);
  });
});
