# Scene plan schema

Save as `plan.json` next to `plan.md`. Validate with:

```bash
bun skills/explainer-video/scripts/explainer-video.mjs validate plan.json
```

## Shape

```json
{
  "topic": "backpropagation",
  "question": "Why does a tiny local derivative update the whole net?",
  "aha": "Each weight only needs the product of the local slope and the incoming error.",
  "audience": "technical adult, no prior DL course",
  "example": "one neuron, two weights, one training example",
  "scenes": [
    {
      "id": "Scene1_Question",
      "visual": "A chain of three circles. Highlight the last one. Fade in the question.",
      "narration": "A neural net is a chain of simple functions. Training asks: if the end is wrong, which earlier knob should move?",
      "duration_s": 16
    },
    {
      "id": "Scene2_LocalSlope",
      "visual": "Morph the chain into a single function graph. Tangent line appears at a point.",
      "narration": "Start locally. The slope at this point tells you how a tiny nudge here changes the output.",
      "duration_s": 18
    }
  ]
}
```

## Rules

- `id` must be a Python class name (`Scene1_Question`).
- `narration` ≤ 80 words. Speakable, not a paragraph of notes.
- `duration_s` is 2–30 per scene. Whole film 30–180s unless the user asked for longer.
- 2–10 scenes. One new idea per scene.
- Geometry in `visual`. Algebra only after the shape is on screen.
