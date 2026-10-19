---
name: explainer-video
version: 0.2.0
description: "Create a short narrated animation that explains an idea through visual reasoning. Use when the user asks for an explainer video or a 3Blue1Brown-style film; deliver a rendered video with checked audio and visuals."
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

# Explainer Video

Resolve this file through symlinks to the skillpack root before opening siblings.
Load `skills/conventions/policy.md` and relevant host guidance once; remote
consumers use the supplied revision-bound conventions capsule.

Deliver a watchable narrated MP4 and editable sources. Reuse the supplied topic,
audience and examples; default to a technical adult and 45–90 seconds when those
choices are open. Identify one question, a concrete example and the visual insight
that answers it. Verify the mechanism before animating a convincing explanation.

For production, load [the recipe](references/production.md),
[visual grammar](references/3b1b-style.md) and [scene plan](references/scene-plan.md).
Use a real renderer and available narration; check the delivered audio and visuals.
Do not claim completion for a storyboard, source file or failed render. Missing
viewing/listening tools remain an explicit verification gap.

Return the MP4 path, runtime, narrator, render quality and editable source paths,
plus material inaccuracies or missing checks. Keep output in the authorized
workspace or scratch; filing to GBrain is separate requested scope. A diagram or
interactive explanation alone does not need this workflow. `teach` owns ongoing
learning; `longform-digest` owns digestion of existing media.
