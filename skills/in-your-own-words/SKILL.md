---
name: in-your-own-words
version: 1.0.2
description: "Play back the user's goal and the problem they are trying to solve. Use when they ask you to restate your understanding before continuing."
triggers:
  - "/in-your-own-words"
  - "in your own words"
  - "play back my goal"
  - "play back the problem before you start"
  - "restate your understanding"
  - "restate my goal"
mutating: false
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan
  version: "1.0.0"
  upstream: https://github.com/cursor/plugins/tree/main/pstack/skills/in-your-own-words
  notes: "Eligible when goal playback is requested; never unsolicited. wait-what re-pitches the last message instead."
---

# In Your Own Words

> Upstream skill content from `cursor/plugins` (`pstack`), licensed MIT.

Resolve this file through symlinks to the skillpack root before opening siblings.
Load `skills/conventions/policy.md` and relevant host guidance once; remote
consumers use the supplied revision-bound conventions capsule.

Restate in your own words what you think the user's goals are and what problem they're trying to solve.

Keep it grounded in what they said. Return the playback to the current task;
this helper adds no mandatory alignment or approval round.
