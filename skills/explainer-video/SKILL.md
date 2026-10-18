---
name: explainer-video
version: 0.1.0
description: |
  Bespoke 3Blue1Brown-style narrated explainer videos on any topic.
  Use when the user wants a 3b1b / Grant Sanderson style film, a custom
  explainer video, or Karpathy's prompt: "Create a 3b1b style video explainer on X."
triggers:
  - "3b1b"
  - "3b1b style"
  - "3blue1brown"
  - "3 blue 1 brown"
  - "grant sanderson style"
  - "explainer video"
  - "explainer film"
  - "video explainer"
  - "narrated explainer"
  - "create a 3b1b style video explainer"
tools:
  - exec
mutating: true
writes_pages: false
---

Before starting the workflow, follow the [skillpack update check](../skillpack-update/references/start.md) once per session when running from a local checkout.

# explainer-video — Bespoke 3Blue1Brown Explainers

Karpathy's 2026-10-02 prompt, made operational:

> Create a 3b1b style video explainer on X. Use my ElevenLabs API key for audio narration.

Source: <https://x.com/karpathy/status/2105819303471976479>

This is the top rung of that ladder (writing → diagrams → HTML → **video**). The job is a **watchable, discardable MP4**, not a Manim tutorial and not a slide deck.

**Distinction:** Hermes `manim-video` is the Manim CE encyclopedia. This skill is the product: topic → short narrated 3b1b film. Load `manim-video` only when a render hits a Manim-specific wall.

## Contract

- Deliver a real `explainer.mp4`. A script, storyboard, or GIF alone is an intermediate result.
- Default runtime 45–90 seconds (hard window 30–180s unless the user asked for longer).
- Visual reasoning is 3b1b: geometry before algebra, one idea per scene, transform not replace. Follow `references/3b1b-style.md`.
- Narration is first-class. Sync picture to voice; do not slap a voiceover on leftover silence.
- Never print, log, or commit API keys. Never put a key in a model prompt.
- Do not install Manim (or anything) globally. Use a project `uv` venv.
- Do not write into `~/brain`. Keep the run in the agent workspace / scratch.
- Do not claim a 3b1b video if Manim did not render. No fabricated media.
- On Telegram, send the MP4 as `MEDIA:/absolute/path/to/explainer.mp4`.

## When not to use

- User asked for a diagram only → Hermes `excalidraw`, not this.
- User asked for an interactive page → HTML, not this.
- User asked to be tutored with a topic graph → `teach`.
- User asked for a long-form digest of an existing video → `longform-digest`.

## Phases

### 0. Preflight

```bash
bun ~/skillpack/skills/explainer-video/scripts/explainer-video.mjs preflight
```

Read the JSON. If `ready_to_render` is false, fix blockers before coding scenes:

- Missing Manim: `uv venv && uv pip install manim` in the **project directory**. macOS LaTeX: `brew install --cask mactex-no-gui` only if `MathTex` is required; many explainers can stay geometric.
- Missing ffmpeg: install it. Stitching is not optional.
- Narration: `elevenlabs` if `ELEVENLABS_API_KEY` is set; otherwise Hermes `text_to_speech` (this machine defaults to `edge`); `macos-say` only as last resort.

Report the chosen narrator in one line. Do not ask the user for a key in chat.

### 1. Understand the topic

Write, before any code:

- One question the video answers.
- One concrete example.
- The aha moment (the visual that makes the idea click).
- Audience (default: technical adult, no course assumed).

Check the facts. A wrong 3b1b video is more convincing than a wrong paragraph — so verify the mechanism before animating it.

### 2. Scene table

Write `plan.md` and `plan.json`. Schema: `references/scene-plan.md`.

Each scene is a row: **visual change | narration | duration**. Validate:

```bash
bun ~/skillpack/skills/explainer-video/scripts/explainer-video.mjs validate plan.json
```

Do not code until this exits 0.

Default arc: question → intuition (geometry) → mechanism → test on the example → one-line takeaway.

### 3. Narration files

Save `narration/NN-<id>.txt` (UTF-8, the spoken words only). Generate audio next to it:

- **ElevenLabs** (only with a key in the environment, never in the prompt):

```bash
# VOICE_ID from env or Hermes tts.elevenlabs.voice_id. Do not echo the key.
curl -sS "https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE_ID:-pNInz6obpgDQGcFmaJgB}" \
  -H "xi-api-key: ${ELEVENLABS_API_KEY}" \
  -H "Content-Type: application/json" \
  -d "{\"text\": $(python3 -c 'import json,sys; print(json.dumps(sys.stdin.read()))' < narration/01.txt), \"model_id\": \"eleven_multilingual_v2\"}" \
  --output narration/01.mp3
```

- **Hermes (default here):** call `text_to_speech` per scene. Do not invent a CLI for it.
- **macOS `say`:** `say -o narration/01.aiff -f narration/01.txt && ffmpeg -y -i narration/01.aiff narration/01.mp3`

If the preferred narrator is missing, fall down the ladder and say so. Karpathy explicitly allows local compute.

### 4. Animate in Manim CE

One class per scene in `script.py`, independently renderable. Shared constants at the top.

```python
from manim import *

BG = "#1C1C1C"
PRIMARY = "#58C4DD"
SECONDARY = "#83C167"
ACCENT = "#FFFF00"
MONO = "Menlo"

class Scene1_Question(Scene):
    def construct(self):
        self.camera.background_color = BG
        title = Text("Why does this work?", font=MONO, font_size=42, color=PRIMARY)
        self.play(Write(title), run_time=1.5)
        self.wait(1.0)
        self.play(FadeOut(title), run_time=0.5)
```

Rules:

- Time the scene to the narration. Prefer `manim-voiceover` when ElevenLabs is in use (`VoiceoverScene` + `tracker.duration`). Otherwise set `run_time` / `self.wait()` so picture ≥ audio, then mux.
- Raw strings for LaTeX: `MathTex(r"\frac{1}{2}")`.
- `buff >= 0.5` for edge text. FadeOut before replacing. Never animate a mobject that is not on screen.
- Iterate at `manim -ql`. Production at `manim -qh` only after a draft is watchable.

Project layout:

```
explainer-<slug>/
  plan.md
  plan.json
  script.py
  narration/
  concat.txt
  explainer.mp4
  media/          # manim output
```

### 5. Stitch and mux

Draft:

```bash
manim -ql script.py Scene1_Question Scene2_Core
```

Concat scenes, then mux narration:

```bash
ffmpeg -y -f concat -safe 0 -i concat.txt -c copy stitched.mp4
ffmpeg -y -i stitched.mp4 -i narration/full.mp3 -c:v copy -c:a aac -b:a 192k -shortest explainer.mp4
```

`buildMuxArgs` / `buildConcatList` in the helper construct these argv lists; they do not run ffmpeg for you.

### 6. Review (required)

Watch and listen to the file. Check:

- The question is answered.
- The aha is visible, not only spoken.
- Labels readable; nothing clipped.
- Pronunciation and joins.
- Runtime in the contracted window.

If a scene is wrong, re-render **that scene only**, restitch. Do not rewrite the whole script.

### 7. Deliver

Return, once:

- Absolute path to `explainer.mp4` (Telegram: `MEDIA:` line).
- Runtime, narrator used, quality flag (`-ql` vs `-qh`).
- Paths to `plan.json` and `script.py` (editable sources).
- Blockers or inaccuracies, if any.

Then stop. The artifact is disposable; do not file it in GBrain unless asked.

## Output Format

```
explainer: /absolute/path/explainer.mp4
runtime_s: 71
narrator: hermes-tts/edge
quality: -ql
sources: plan.json, script.py
```

Plus the `MEDIA:` line on Telegram.

## Anti-Patterns

- Returning Manim source and calling it done.
- Ken Burns over bullet slides branded as 3b1b.
- Putting `ELEVENLABS_API_KEY` in a prompt, commit, or chat.
- Installing `manim` with system `pip` / Homebrew python.
- Writing the film into `~/brain` or committing `media/`.
- Fabricating a render when Manim/ffmpeg failed.
- Algebra-first boards with no geometric setup.
- Scene duration shorter than the spoken line.
- Asking the user for a key or a voice ID in chat.

## Tools Used

- `scripts/explainer-video.mjs` — preflight, plan validation, ffmpeg argv.
- Manim Community Edition — 3b1b renderer.
- ffmpeg — concat + mux.
- Hermes `text_to_speech` or ElevenLabs — narration.
- Optional: Hermes `manim-video` references when a Manim API question is blocking.
