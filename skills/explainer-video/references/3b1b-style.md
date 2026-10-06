# 3Blue1Brown visual grammar (compact)

This is not a Grant Sanderson impersonation. It is the visual reasoning that makes those videos work.

## Non-negotiables

1. **Geometry before algebra.** Show the shape, then the equation.
2. **One new idea per scene.** If two ideas fight for the frame, split the scene.
3. **Transform, don't replace.** Morph the old object into the new one so the viewer keeps the thread.
4. **Opacity is attention.** Primary 1.0, context 0.4, axes/grid 0.15. Never everything at full brightness.
5. **Breathing room.** After a reveal, wait. A 1.5–3s pause after the aha is not wasted time.
6. **Color means a concept.** If the error signal is yellow, it stays yellow.
7. **Empty space.** Leave ~15% of the frame unused. Clutter is a failed explanation.
8. **Dark ground, light figure.** Default background `#1C1C1C`.

## Palette (classic)

- Background `#1C1C1C`
- Primary `#58C4DD` (BLUE)
- Secondary `#83C167` (GREEN)
- Accent `#FFFF00` (YELLOW)
- Highlight `#FC6255` (RED)

## Motion vocabulary (keep it small)

`Write`, `Create`, `FadeIn`, `Transform` / `ReplacementTransform`, `Indicate`, `FadeOut`. Do not invent a new entry animation every scene.

## Typography

Use a monospace font for `Text` (`Menlo`). Math goes through `MathTex` (LaTeX). Minimum body size 24.

## What this is not

- A slide deck with Ken Burns pans
- A talking-head over bullet points
- A stock-motion After Effects template
- An HTML page recorded from the browser

If Manim cannot run, do not ship a fake 3b1b video. Report the blocker and install Manim CE into a project `uv` venv.
