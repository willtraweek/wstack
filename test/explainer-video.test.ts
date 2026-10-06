import { describe, expect, it } from 'bun:test';
import {
  buildConcatList,
  buildMuxArgs,
  resolveNarrationProvider,
  runPreflight,
  validateScenePlan,
} from '../skills/explainer-video/scripts/explainer-video.mjs';

const basePlan = {
  topic: 'backprop',
  question: 'Why does a local slope update the whole net?',
  aha: 'Error flows backward as a product of local slopes.',
  scenes: [
    {
      id: 'Scene1_Question',
      visual: 'A chain of three circles.',
      narration: 'A net is a chain of simple functions.',
      duration_s: 16,
    },
    {
      id: 'Scene2_Slope',
      visual: 'A tangent appears on a curve.',
      narration: 'The local slope says how a tiny nudge changes the output.',
      duration_s: 18,
    },
  ],
};

describe('explainer-video helpers', () => {
  it('prefers ElevenLabs when a key is present and never echoes it', () => {
    const provider = resolveNarrationProvider({ ELEVENLABS_API_KEY: 'sk-test' });
    expect(provider.id).toBe('elevenlabs');
    expect(provider.local).toBe(false);
    expect(JSON.stringify(provider)).not.toContain('sk-test');
  });

  it('falls back to Hermes TTS without a key', () => {
    const provider = resolveNarrationProvider({});
    expect(provider.id).toBe('hermes-tts');
    expect(provider.local).toBe(true);
    expect(provider.provider).toBe('edge');
  });

  it('accepts a two-scene 3b1b plan', () => {
    const result = validateScenePlan(basePlan);
    expect(result.ok).toBe(true);
    expect(result.scene_count).toBe(2);
    expect(result.total_duration_s).toBe(34);
  });

  it('rejects algebra-free plans that skip the aha and overlong narration', () => {
    const bad = {
      topic: 'x',
      question: '',
      scenes: [
        { id: '1bad', visual: '', narration: 'word '.repeat(90), duration_s: 1 },
      ],
    };
    const result = validateScenePlan(bad);
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('missing question');
    expect(result.errors.join(' ')).toContain('missing aha');
    expect(result.errors.join(' ')).toContain('at least 2 scenes');
    expect(result.errors.join(' ')).toContain('Python-class-safe');
    expect(result.errors.join(' ')).toContain('too long');
  });

  it('builds concat and mux argv without running ffmpeg', () => {
    const list = buildConcatList(['a.mp4', 'b.mp4']);
    expect(list).toContain("file 'a.mp4'");
    expect(list).toContain("file 'b.mp4'");
    const args = buildMuxArgs({
      sceneVideos: ['stitched.mp4'],
      narrationAudio: 'full.mp3',
      output: 'explainer.mp4',
    });
    expect(args[0]).toBe('ffmpeg');
    expect(args).toContain('stitched.mp4');
    expect(args).toContain('full.mp3');
    expect(args.at(-1)).toBe('explainer.mp4');
  });

  it('reports a preflight object with a narrator and does not throw if Manim is missing', () => {
    const report = runPreflight({ env: {}, checkCommands: false });
    expect(report.narration.id).toBe('hermes-tts');
    expect(report.ready_to_render).toBe(true);
    const live = runPreflight({ env: {} });
    expect(live.tools).toHaveProperty('ffmpeg');
    expect(live.tools).toHaveProperty('manim');
    expect(Array.isArray(live.blockers)).toBe(true);
  });
});
