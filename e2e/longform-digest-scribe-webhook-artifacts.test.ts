import { describe, expect, it } from 'bun:test';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const REPO_ROOT = resolve(import.meta.dir, '..');
const SCRIPT = join(REPO_ROOT, 'skills/longform-digest/scripts/scribe-webhook-artifacts.mjs');

describe('longform-digest Scribe webhook helper E2E', () => {
  it('turns an ElevenLabs webhook payload into the canonical artifact family', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'longform-digest-e2e-'));
    const input = join(dir, 'latest.json');
    writeFileSync(input, JSON.stringify({
      type: 'speech_to_text_transcription',
      data: {
        request_id: 'req_test',
        transcription: {
          language_code: 'eng',
          text: 'One two. Three four.',
          words: [
            { text: 'One', start: 0, end: 0.2, type: 'word', speaker_id: 'speaker_0' },
            { text: ' ', start: 0.2, end: 0.2, type: 'spacing', speaker_id: 'speaker_0' },
            { text: 'two.', start: 0.2, end: 0.5, type: 'word', speaker_id: 'speaker_0' },
            { text: 'Three', start: 5, end: 5.2, type: 'word', speaker_id: 'speaker_1' },
            { text: ' ', start: 5.2, end: 5.2, type: 'spacing', speaker_id: 'speaker_1' },
            { text: 'four.', start: 5.2, end: 5.5, type: 'word', speaker_id: 'speaker_1' },
          ],
        },
      },
    }));

    const proc = Bun.spawnSync([
      'node', SCRIPT,
      '--input', input,
      '--out-dir', dir,
      '--prefix', 'transcript.single.webhook',
      '--window-seconds', '3',
    ]);
    expect(proc.exitCode).toBe(0);

    const manifestPath = join(dir, 'transcript.single.webhook.artifacts.json');
    expect(existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    expect(existsSync(manifest.raw)).toBe(true);
    expect(existsSync(manifest.markdown)).toBe(true);
    expect(existsSync(manifest.segments)).toBe(true);
    expect(existsSync(manifest.validation)).toBe(true);
    expect(existsSync(manifest.windows_manifest)).toBe(true);
    expect(manifest.word_entries).toBe(6);
    expect(manifest.window_count).toBe(2);
  });
});
