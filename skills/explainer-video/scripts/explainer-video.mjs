#!/usr/bin/env bun
/**
 * Deterministic helpers for the explainer-video skill.
 * Preflight, scene-plan validation, and ffmpeg argv construction.
 * Does not render, call TTS, or print secrets.
 */
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const DEFAULT_ELEVENLABS_VOICE = 'pNInz6obpgDQGcFmaJgB'; // Hermes config default (Adam)
const MIN_SCENES = 2;
const MAX_SCENES = 10;
const MIN_SCENE_S = 2;
const MAX_SCENE_S = 30;
const TARGET_TOTAL_MIN_S = 30;
const TARGET_TOTAL_MAX_S = 180;

export function resolveNarrationProvider(env = process.env) {
  const key = String(env.ELEVENLABS_API_KEY || '').trim();
  if (key) {
    return {
      id: 'elevenlabs',
      quality: 'high',
      local: false,
      voice_id: String(env.ELEVENLABS_VOICE_ID || DEFAULT_ELEVENLABS_VOICE).trim(),
      note: 'Uses ElevenLabs credits. Never print or commit the key. Use available narration tooling; see references/production.md.',
    };
  }
  if (env.EXPLAINER_TTS === 'say' || env.SAY_FORCE === '1') {
    return {
      id: 'macos-say',
      quality: 'low',
      local: true,
      note: 'Last-resort local fallback. Prefer Hermes text_to_speech (edge) when available.',
    };
  }
  return {
    id: 'hermes-tts',
    quality: 'medium',
    local: true,
    provider: String(env.HERMES_TTS_PROVIDER || 'edge').trim() || 'edge',
    note: 'Use the Hermes text_to_speech tool per scene. Default provider is edge (free, local-ish).',
  };
}

export function validateScenePlan(plan) {
  const errors = [];
  if (!plan || typeof plan !== 'object' || Array.isArray(plan)) {
    return { ok: false, errors: ['plan must be an object'], total_duration_s: 0, scene_count: 0 };
  }
  for (const key of ['topic', 'question', 'aha']) {
    if (typeof plan[key] !== 'string' || !plan[key].trim()) errors.push(`missing ${key}`);
  }
  if (!Array.isArray(plan.scenes)) {
    errors.push('scenes must be an array');
    return { ok: false, errors, total_duration_s: 0, scene_count: 0 };
  }
  if (plan.scenes.length < MIN_SCENES) errors.push(`need at least ${MIN_SCENES} scenes`);
  if (plan.scenes.length > MAX_SCENES) errors.push(`cap is ${MAX_SCENES} scenes; split the topic`);

  let total = 0;
  const ids = new Set();
  plan.scenes.forEach((scene, i) => {
    const label = `scenes[${i}]`;
    if (!scene || typeof scene !== 'object') {
      errors.push(`${label} must be an object`);
      return;
    }
    if (typeof scene.id !== 'string' || !/^[A-Za-z][A-Za-z0-9_-]*$/.test(scene.id)) {
      errors.push(`${label}.id must be a Python-class-safe identifier`);
    } else if (ids.has(scene.id)) {
      errors.push(`${label}.id duplicate: ${scene.id}`);
    } else {
      ids.add(scene.id);
    }
    if (typeof scene.visual !== 'string' || !scene.visual.trim()) errors.push(`${label}.visual required`);
    if (typeof scene.narration !== 'string' || !scene.narration.trim()) errors.push(`${label}.narration required`);
    else if (scene.narration.trim().split(/\s+/).length > 80) errors.push(`${label}.narration is too long (>80 words)`);
    const duration = Number(scene.duration_s);
    if (!Number.isFinite(duration)) errors.push(`${label}.duration_s must be a number`);
    else if (duration < MIN_SCENE_S || duration > MAX_SCENE_S) {
      errors.push(`${label}.duration_s must be ${MIN_SCENE_S}–${MAX_SCENE_S}`);
    } else {
      total += duration;
    }
  });

  if (total && (total < TARGET_TOTAL_MIN_S || total > TARGET_TOTAL_MAX_S)) {
    errors.push(`total duration ${total}s is outside the ${TARGET_TOTAL_MIN_S}–${TARGET_TOTAL_MAX_S}s default window`);
  }

  return {
    ok: errors.length === 0,
    errors,
    total_duration_s: total,
    scene_count: plan.scenes.length,
  };
}

export function buildMuxArgs({ sceneVideos, narrationAudio, output }) {
  if (!Array.isArray(sceneVideos) || sceneVideos.length === 0) {
    throw new Error('sceneVideos is required');
  }
  if (typeof output !== 'string' || !output.trim()) throw new Error('output is required');
  if (sceneVideos.length === 1 && !narrationAudio) {
    return ['ffmpeg', '-y', '-i', sceneVideos[0], '-c', 'copy', output];
  }
  if (sceneVideos.length === 1 && narrationAudio) {
    return [
      'ffmpeg', '-y',
      '-i', sceneVideos[0],
      '-i', narrationAudio,
      '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
      '-shortest',
      output,
    ];
  }
  // Multi-scene: caller concatenates first; this helper only muxes a stitched video + audio.
  throw new Error('pass a single stitched video in sceneVideos[0]; concatenate scenes first');
}

export function buildConcatList(sceneVideos) {
  if (!Array.isArray(sceneVideos) || sceneVideos.length < 2) {
    throw new Error('concat needs at least two scene videos');
  }
  return sceneVideos.map((p) => `file '${String(p).replaceAll("'", "\\'")}'`).join('\n') + '\n';
}

function commandExists(cmd) {
  const result = spawnSync('sh', ['-c', `command -v ${cmd}`], { encoding: 'utf8' });
  return result.status === 0 && Boolean(result.stdout.trim());
}

function pythonImport(mod) {
  const result = spawnSync('python3', ['-c', `import ${mod}`], { encoding: 'utf8' });
  return result.status === 0;
}

export function runPreflight({ env = process.env, checkCommands = true } = {}) {
  const narration = resolveNarrationProvider(env);
  const tools = {
    ffmpeg: checkCommands ? commandExists('ffmpeg') : null,
    python3: checkCommands ? commandExists('python3') : null,
    uv: checkCommands ? commandExists('uv') : null,
    manim: checkCommands ? commandExists('manim') || pythonImport('manim') : null,
    pdflatex: checkCommands ? commandExists('pdflatex') : null,
    say: checkCommands ? commandExists('say') : null,
  };
  const blockers = [];
  if (checkCommands && !tools.ffmpeg) blockers.push('ffmpeg is required to stitch/mux the final MP4');
  if (checkCommands && !tools.manim) {
    blockers.push('Manim CE is not installed. Create a project venv with `uv` (do not install globally) before claiming a 3b1b render.');
  }
  return {
    narration,
    tools,
    blockers,
    ready_to_render: blockers.length === 0,
    latex_optional: checkCommands ? Boolean(tools.pdflatex) : null,
  };
}

function printJson(value) {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}

export function run(argv = process.argv.slice(2)) {
  const [cmd, file] = argv;
  if (!cmd || cmd === 'preflight') {
    printJson(runPreflight());
    return 0;
  }
  if (cmd === 'validate') {
    if (!file) throw new Error('validate requires a plan.json path');
    if (!existsSync(file)) throw new Error(`plan not found: ${file}`);
    const plan = JSON.parse(readFileSync(file, 'utf8'));
    const result = validateScenePlan(plan);
    printJson(result);
    return result.ok ? 0 : 2;
  }
  throw new Error(`unknown command: ${cmd}`);
}

if (import.meta.main) {
  try {
    process.exit(run());
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }
}
