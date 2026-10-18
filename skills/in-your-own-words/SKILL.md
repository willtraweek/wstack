---
name: in-your-own-words
version: 1.0.0
description: "Restate in your own words what you think the user's goals are and what problem they're trying to solve. Use for /in-your-own-words."
disable-model-invocation: true
triggers:
  - "/in-your-own-words"
  - "in your own words"
  - "play back my goal"
  - "play back the problem before you start"
mutating: false
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan
  version: "1.0.0"
  upstream: https://github.com/cursor/plugins/tree/main/pstack/skills/in-your-own-words
  notes: "User-invoked playback of the user's goal before work starts. wait-what re-pitches the last message instead."
---

Before starting the workflow, follow the [skillpack update check](../skillpack-update/references/start.md) once per session when running from a local checkout.

# In Your Own Words

> Upstream skill content from `cursor/plugins` (`pstack`), licensed MIT.

Restate in your own words what you think the user's goals are and what problem they're trying to solve.
