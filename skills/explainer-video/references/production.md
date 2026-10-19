# Production recipe

Use after the question, example and intended visual insight are clear. Paths below
are relative to the resolved skill directory or the film workspace, as labeled.
The local helper is dependency-free JavaScript runnable with Bun.

## Preflight and plan

Run `bun <resolved-skill-dir>/scripts/explainer-video.mjs preflight`.
Treat its narrator as a suggestion: confirm the host exposes that TTS capability.
A preflight tools check alone does not prove narration or a render works.
Use an available configured TTS tool or local narrator; report a substitution.
Use an existing ElevenLabs credential only within the task's authorized service
use. Never request a key in chat, echo it, or put it in source/model prompts.

Use a project-local environment for Manim CE. For example, prepare a venv with
`uv venv`, install with `uv pip install manim`, and run through that environment.
Use an available ffmpeg for stitching. Prefer geometry/Text over LaTeX when it
avoids an unnecessary dependency. Missing renderer/system dependencies are exact
blockers; do not silently install global packages or substitute fake media.

Write `plan.md` and `plan.json` using [scene-plan.md](scene-plan.md), then validate:
`bun <resolved-skill-dir>/scripts/explainer-video.mjs validate plan.json`.
The current validator supports 2–10 scenes, 2–30 seconds each and 30–180 seconds
total. For an explicitly requested longer film, plan validated segments and verify
the full requested duration separately; the default validator is not an override
of user scope. Python scene class names must be valid identifiers.

## Narration and animation

Save spoken text in `narration/NN-id.txt`. Generate audio per scene through the
actual TTS tool/API, using current official documentation when an API recipe is
needed. Hermes text_to_speech is one optional capability, not an assumed host.
On macOS, `say -o narration/01.aiff -f narration/01.txt` is a local fallback;
convert with ffmpeg when needed. Check actual audio durations rather than estimates.

Use one independently renderable Manim class per scene in `script.py`.
Follow [visual grammar](3b1b-style.md); keep concept colors consistent, labels
readable and objects in frame. Show geometry before algebra and let reveals breathe.
Use raw strings for LaTeX. Iterate with `manim -ql script.py <SceneClass>` before
higher-quality `-qh` renders. Time motion and holds to the actual narration;
voiceover timing support can help when installed. Picture must cover spoken audio.

## Stitch, inspect and deliver

Align each scene with its audio before concatenating, or build narration with the
same timed gaps as the video. Simply concatenating speech independently can drift
at scene joins. `buildConcatList` and `buildMuxArgs` in the helper construct ffmpeg
inputs/argv; they do not run a renderer or mixer. Its mux uses `-shortest`, so
compare input durations first and reject accidental truncation of speech/content.

Retain `plan.json`, `plan.md`, `script.py` and narration beside `explainer.mp4`.
Inspect the final video and listen to the final audio: verify the question is
answered, the insight is visible, labels are unclipped, pronunciation/joins work
and runtime fits the request. Check container duration and audio/video streams
with ffprobe. Fix the affected scene and restitch when needed. Stream metadata
alone cannot establish perceptual quality; report any unavailable inspection.
Return the real artifact path and sources through the host's supported media
surface. Never claim a successful render or listen that did not occur.
