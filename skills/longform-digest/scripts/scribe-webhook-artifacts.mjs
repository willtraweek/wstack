#!/usr/bin/env node
/**
 * Normalize an ElevenLabs Scribe webhook/speech-to-text response into the
 * artifact set expected by skills/longform-digest.
 *
 * Usage:
 *   node skills/longform-digest/scripts/scribe-webhook-artifacts.mjs \
 *     --input webhook-latest.json \
 *     --out-dir /path/to/work \
 *     --prefix transcript.single.webhook \
 *     --window-seconds 600
 */
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export function timestamp(seconds = 0) {
  const sec = Math.max(0, Number(seconds) || 0);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function extractTranscription(payload) {
  if (!payload || typeof payload !== 'object') throw new Error('input JSON must be an object');
  if (payload.data?.transcription) return payload.data.transcription;
  if (payload.transcription) return payload.transcription;
  if (Array.isArray(payload.words) || typeof payload.text === 'string') return payload;
  throw new Error('no transcription found at data.transcription, transcription, or root transcript object');
}

function normalizeSpace(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

export function buildSegments(words, opts = {}) {
  const maxChars = opts.maxChars ?? 1200;
  const softMaxChars = opts.softMaxChars ?? 700;
  const maxGapSeconds = opts.maxGapSeconds ?? 2.5;
  const segments = [];
  let cur = null;
  let lastEnd = null;

  for (const entry of words || []) {
    if (!entry || typeof entry !== 'object') continue;
    const type = entry.type || 'word';
    const text = entry.text || '';
    const speakerId = entry.speaker_id || entry.speaker || 'UNKNOWN';
    const start = typeof entry.start === 'number' ? entry.start : null;
    const end = typeof entry.end === 'number' ? entry.end : null;

    if (type === 'spacing') {
      if (cur) cur.text += text;
      continue;
    }

    const gap = typeof start === 'number' && typeof lastEnd === 'number' ? start - lastEnd : 0;
    let split = cur == null;
    if (!split && speakerId !== cur.speaker_id) split = true;
    if (!split && (type === 'audio_event' || cur.type === 'audio_event')) split = true;
    if (!split && gap > maxGapSeconds) split = true;
    if (!split && cur.text.length > softMaxChars && /[.!?]["')\]]?\s*$/.test(cur.text)) split = true;
    if (!split && cur.text.length > maxChars) split = true;

    if (split) {
      if (cur) {
        cur.text = normalizeSpace(cur.text);
        segments.push(cur);
      }
      cur = { start, end, speaker_id: speakerId, type, text };
    } else {
      cur.text += text;
      if (typeof end === 'number') cur.end = end;
      if (type === 'audio_event') cur.type = 'audio_event';
    }

    if (typeof end === 'number') lastEnd = end;
  }

  if (cur) {
    cur.text = normalizeSpace(cur.text);
    segments.push(cur);
  }
  return segments;
}

export function validateTranscript(transcription, rawPath = null) {
  const words = Array.isArray(transcription.words) ? transcription.words : [];
  const starts = [];
  const ends = [];
  const speakerCounts = new Map();
  const typeCounts = new Map();
  let nonSpacingTurns = 0;
  let prevSpeaker = null;

  for (const entry of words) {
    if (!entry || typeof entry !== 'object') continue;
    if (typeof entry.start === 'number') starts.push(entry.start);
    if (typeof entry.end === 'number') ends.push(entry.end);
    const speaker = entry.speaker_id || entry.speaker || 'UNKNOWN';
    const type = entry.type || 'UNKNOWN';
    speakerCounts.set(speaker, (speakerCounts.get(speaker) || 0) + 1);
    typeCounts.set(type, (typeCounts.get(type) || 0) + 1);
    if (type !== 'spacing' && speaker !== prevSpeaker) {
      nonSpacingTurns += 1;
      prevSpeaker = speaker;
    }
  }

  const timestampStart = starts.length ? Math.min(...starts) : null;
  const timestampEnd = ends.length ? Math.max(...ends) : null;
  return {
    status: 'received_validated',
    path: rawPath,
    bytes: rawPath ? statSync(rawPath).size : null,
    language_code: transcription.language_code,
    language_probability: transcription.language_probability,
    text_chars: String(transcription.text || '').length,
    words: words.length,
    timestamp_start: timestampStart,
    timestamp_end: timestampEnd,
    coverage_seconds: timestampStart != null && timestampEnd != null ? timestampEnd - timestampStart : null,
    speaker_counts: [...speakerCounts.entries()].sort((a, b) => b[1] - a[1]),
    type_counts: [...typeCounts.entries()].sort((a, b) => b[1] - a[1]),
    speaker_turn_count_nonspacing: nonSpacingTurns,
    first_word: words[0] || null,
    last_word: words[words.length - 1] || null,
  };
}

export function writeArtifacts({ inputPath, outDir, prefix = 'transcript.single.webhook', windowSeconds = 600 }) {
  mkdirSync(outDir, { recursive: true });
  const payload = JSON.parse(readFileSync(inputPath, 'utf8'));
  const transcription = extractTranscription(payload);
  const words = Array.isArray(transcription.words) ? transcription.words : [];
  const rawPath = join(outDir, `${prefix}.raw.json`);
  writeFileSync(rawPath, JSON.stringify(transcription, null, 2));

  const segments = buildSegments(words);
  const segmentsPath = join(outDir, `${prefix}.segments.json`);
  writeFileSync(segmentsPath, JSON.stringify(segments, null, 2));

  const mdPath = join(outDir, `${prefix}.raw.md`);
  const md = [
    '# Single-job ElevenLabs Scribe transcript',
    '',
    `Source JSON: \`${rawPath}\``,
    '',
    `Entries: ${words.length}; normalized segments: ${segments.length}`,
    '',
    ...segments.flatMap((seg) => [
      `[${timestamp(seg.start)}–${timestamp(seg.end)}] ${seg.speaker_id}: ${seg.text}`,
      '',
    ]),
  ];
  writeFileSync(mdPath, md.join('\n'));

  const windowsDir = join(outDir, `windows-${prefix}`);
  mkdirSync(windowsDir, { recursive: true });
  const maxEnd = Math.max(0, ...segments.map((s) => Number(s.end) || 0));
  const manifest = [];
  for (let start = 0; start <= maxEnd + windowSeconds; start += windowSeconds) {
    const end = start + windowSeconds;
    const windowSegments = segments.filter((seg) => typeof seg.start === 'number' && seg.start >= start && seg.start < end);
    if (!windowSegments.length) continue;
    const body = [
      `# Window ${timestamp(start)}–${timestamp(end)}`,
      '',
      ...windowSegments.flatMap((seg) => [
        `[${timestamp(seg.start)}–${timestamp(seg.end)}] ${seg.speaker_id}: ${seg.text}`,
        '',
      ]),
    ].join('\n');
    const file = join(windowsDir, `window-${String(start).padStart(5, '0')}-${String(end).padStart(5, '0')}.md`);
    writeFileSync(file, body);
    manifest.push({ file, start, end, segments: windowSegments.length, chars: body.length });
  }
  const windowsManifestPath = join(windowsDir, 'manifest.json');
  writeFileSync(windowsManifestPath, JSON.stringify(manifest, null, 2));

  const validation = validateTranscript(transcription, rawPath);
  const validationPath = join(outDir, `${prefix}.validation.json`);
  writeFileSync(validationPath, JSON.stringify(validation, null, 2));

  const artifactManifest = {
    raw: rawPath,
    markdown: mdPath,
    segments: segmentsPath,
    validation: validationPath,
    windows_dir: windowsDir,
    windows_manifest: windowsManifestPath,
    word_entries: words.length,
    segments_count: segments.length,
    window_count: manifest.length,
    timestamp_start: validation.timestamp_start,
    timestamp_end: validation.timestamp_end,
    speaker_counts: validation.speaker_counts,
  };
  const artifactsPath = join(outDir, `${prefix}.artifacts.json`);
  writeFileSync(artifactsPath, JSON.stringify(artifactManifest, null, 2));
  return artifactManifest;
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) args[key] = true;
    else {
      args[key] = next;
      i += 1;
    }
  }
  return args;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs(process.argv.slice(2));
  if (!args.input || !args['out-dir']) {
    console.error('Usage: scribe-webhook-artifacts.mjs --input payload.json --out-dir DIR [--prefix transcript.single.webhook] [--window-seconds 600]');
    process.exit(2);
  }
  const manifest = writeArtifacts({
    inputPath: args.input,
    outDir: args['out-dir'],
    prefix: args.prefix || 'transcript.single.webhook',
    windowSeconds: Number(args['window-seconds'] || 600),
  });
  console.log(JSON.stringify(manifest, null, 2));
}
