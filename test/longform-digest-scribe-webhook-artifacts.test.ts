import { describe, expect, it } from 'bun:test';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildSegments, extractTranscription, timestamp, validateTranscript, writeArtifacts } from '../skills/longform-digest/scripts/scribe-webhook-artifacts.mjs';

describe('longform-digest Scribe webhook artifact helper', () => {
  const transcription = {
    language_code: 'eng',
    language_probability: 0.99,
    text: 'Hello world. Hi Joe.',
    words: [
      { text: 'Hello', start: 1, end: 1.2, type: 'word', speaker_id: 'speaker_0' },
      { text: ' ', start: 1.2, end: 1.2, type: 'spacing', speaker_id: 'speaker_0' },
      { text: 'world.', start: 1.2, end: 1.6, type: 'word', speaker_id: 'speaker_0' },
      { text: 'Hi', start: 4.5, end: 4.7, type: 'word', speaker_id: 'speaker_1' },
      { text: ' ', start: 4.7, end: 4.7, type: 'spacing', speaker_id: 'speaker_1' },
      { text: 'Joe.', start: 4.7, end: 5, type: 'word', speaker_id: 'speaker_1' },
    ],
  };

  it('extracts root or webhook payload transcription', () => {
    expect(extractTranscription(transcription)).toBe(transcription);
    expect(extractTranscription({ data: { transcription } })).toBe(transcription);
    expect(() => extractTranscription({ data: {} })).toThrow('no transcription found');
  });

  it('formats timestamps and builds turn-aware segments', () => {
    expect(timestamp(3661.9)).toBe('01:01:01');
    const segments = buildSegments(transcription.words);
    expect(segments).toHaveLength(2);
    expect(segments[0]).toMatchObject({ speaker_id: 'speaker_0', text: 'Hello world.' });
    expect(segments[1]).toMatchObject({ speaker_id: 'speaker_1', text: 'Hi Joe.' });
  });

  it('validates and writes deterministic artifact set', () => {
    const dir = mkdtempSync(join(tmpdir(), 'scribe-webhook-artifacts-'));
    const input = join(dir, 'webhook.json');
    writeFileSync(input, JSON.stringify({ type: 'speech_to_text_transcription', data: { transcription } }));

    const manifest = writeArtifacts({ inputPath: input, outDir: dir, prefix: 'test.single', windowSeconds: 3 });
    expect(existsSync(manifest.raw)).toBe(true);
    expect(existsSync(manifest.markdown)).toBe(true);
    expect(existsSync(manifest.segments)).toBe(true);
    expect(existsSync(manifest.validation)).toBe(true);
    expect(existsSync(manifest.windows_manifest)).toBe(true);
    expect(manifest.word_entries).toBe(6);
    expect(manifest.segments_count).toBe(2);

    const validation = JSON.parse(readFileSync(manifest.validation, 'utf8'));
    expect(validation.timestamp_start).toBe(1);
    expect(validation.timestamp_end).toBe(5);
    expect(validation.speaker_turn_count_nonspacing).toBe(2);
    expect(validateTranscript(transcription).speaker_counts[0]).toEqual(['speaker_0', 3]);
  });
});
