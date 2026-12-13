import { describe, expect, it } from 'vitest';
import { audioExt, fileName, noteMarkdown, notesJsonl, notesMarkdown } from '../src/export';
import { defaultLanguage, modelId, modelLabel } from '../src/models';
import { noteTitle, searchNotes, type Note } from '../src/notes';

function note(p: Partial<Note> = {}): Note {
  return {
    id: 'n-1',
    createdAt: '2026-12-05T14:03:00.000Z',
    updatedAt: '2026-12-05T14:05:00.000Z',
    duration: 83.4,
    segments: [
      { start: 0, end: 4.2, text: 'Remember to buy apples and bananas.' },
      { start: 4.2, end: 9, text: 'Then call the bakery about the cake.' },
    ],
    status: 'done',
    model: 'onnx-community/whisper-base.en',
    source: 'recording',
    mimeType: 'audio/webm;codecs=opus',
    audioBytes: 52_000,
    ...p,
  };
}

describe('noteMarkdown', () => {
  it('has a title, a details line and timestamped lines', () => {
    expect(noteMarkdown(note(), { timeZone: 'UTC' })).toBe(
      [
        '# Remember to buy apples and bananas',
        '',
        '2026-12-05 14:03 · 1:23 · Whisper base (English)',
        '',
        '[0:00] Remember to buy apples and bananas.',
        '',
        '[0:04] Then call the bakery about the cake.',
        '',
      ].join('\n'),
    );
  });

  it('can leave the timestamps out, and marks edits and languages', () => {
    const md = noteMarkdown(note({ title: 'Errands', edited: true, model: 'onnx-community/whisper-tiny', language: 'de', task: 'translate' }), { timeZone: 'UTC', timestamps: false });
    expect(md).toContain('# Errands\n');
    expect(md).toContain('1:23 · Whisper tiny · German → English · edited');
    expect(md).toContain('\nRemember to buy apples and bananas. Then call the bakery about the cake.\n');
  });

  it('joins several notes oldest first', () => {
    const md = notesMarkdown([note({ id: 'b', createdAt: '2026-12-06T10:00:00Z', title: 'Later' }), note({ id: 'a', title: 'Earlier' })], { timeZone: 'UTC' });
    expect(md.indexOf('# Earlier')).toBeLessThan(md.indexOf('# Later'));
    expect(md).toContain('\n---\n\n# Later');
  });
});

describe('notesJsonl', () => {
  it('writes a meta line then one self-contained line per note', () => {
    const text = notesJsonl([note()], { now: new Date('2026-12-07T00:00:00Z'), timeZone: 'America/Los_Angeles' });
    expect(text.endsWith('\n')).toBe(true);
    const lines = text.trim().split('\n').map((l) => JSON.parse(l));
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject({ type: 'meta', app: 'voicenotes', format_version: 1, exported_at: '2026-12-07T00:00:00.000Z', time_zone: 'America/Los_Angeles', note_count: 1 });
    expect(lines[1]).toEqual({
      type: 'note',
      id: 'n-1',
      created_at: '2026-12-05T14:03:00.000Z',
      updated_at: '2026-12-05T14:05:00.000Z',
      title: 'Remember to buy apples and bananas',
      title_is_custom: false,
      duration_s: 83.4,
      source: 'recording',
      file_name: null,
      audio_type: 'audio/webm;codecs=opus',
      audio_bytes: 52000,
      model: 'onnx-community/whisper-base.en',
      language: null,
      task: null,
      edited: false,
      status: 'done',
      text: 'Remember to buy apples and bananas. Then call the bakery about the cake.',
      segments: [
        { start_s: 0, end_s: 4.2, text: 'Remember to buy apples and bananas.' },
        { start_s: 4.2, end_s: 9, text: 'Then call the bakery about the cake.' },
      ],
    });
  });
});

describe('file names', () => {
  it('are safe and carry the right extension', () => {
    expect(fileName('Call: Sam / re "cake"…', 'md')).toBe('Call Sam re cake.md');
    expect(fileName('', 'md')).toBe('voice note.md');
    expect(audioExt('audio/mp4')).toBe('m4a');
    expect(audioExt('audio/webm;codecs=opus')).toBe('webm');
    expect(audioExt('audio/wav')).toBe('wav');
    expect(audioExt('audio/mpeg')).toBe('mp3');
  });
});

describe('titles and search', () => {
  it('uses the first words, or the custom title', () => {
    expect(noteTitle(note({ segments: [{ start: 0, end: 1, text: 'Short one.' }] }))).toBe('Short one');
    expect(noteTitle(note({ segments: [{ start: 0, end: 1, text: 'Is it raining? Take the umbrella.' }] }))).toBe('Is it raining?');
    expect(noteTitle(note({ segments: [{ start: 0, end: 1, text: 'so I was thinking we could maybe move the meeting to next week if that works' }] }))).toBe('So I was thinking we could maybe move the…');
    expect(noteTitle(note({ title: ' Groceries ' }))).toBe('Groceries');
    expect(noteTitle(note({ segments: [], status: 'transcribing' }))).toBe('New voice note');
    expect(noteTitle(note({ segments: [], fileName: 'interview' }))).toBe('interview');
  });

  it('matches every word, ignoring case and accents, newest first, with a snippet', () => {
    const a = note({ id: 'a', createdAt: '2026-12-01T00:00:00Z' });
    const b = note({ id: 'b', createdAt: '2026-12-03T00:00:00Z', segments: [{ start: 0, end: 1, text: 'Order the café crème for Zoë.' }] });
    expect(searchNotes([a, b], '').map((h) => h.note.id)).toEqual(['b', 'a']);
    expect(searchNotes([a, b], 'APPLES bakery').map((h) => h.note.id)).toEqual(['a']);
    expect(searchNotes([a, b], 'apples cafe')).toEqual([]);
    const hit = searchNotes([a, b], 'creme')[0];
    expect(hit.note.id).toBe('b');
    expect(hit.snippet).toEqual(['Order the café ', 'crème', ' for Zoë.']);
    expect(searchNotes([a, b], 'cafe')[0].snippet?.[1]).toBe('café');
  });
});

describe('models', () => {
  it('names repos and maps browser languages', () => {
    expect(modelId('tiny', true)).toBe('onnx-community/whisper-tiny.en');
    expect(modelId('base', false)).toBe('onnx-community/whisper-base');
    expect(modelLabel('onnx-community/whisper-tiny.en')).toBe('Whisper tiny (English)');
    expect(defaultLanguage('de-AT')).toBe('de');
    expect(defaultLanguage('nb-NO')).toBe('no');
    expect(defaultLanguage('xx')).toBe('en');
  });
});
