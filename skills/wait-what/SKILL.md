---
name: wait-what
version: 1.0.0
description: "Stop. That last message did not land: re-pitch it."
disable-model-invocation: true
triggers:
  - "wait what"
  - "I don't follow"
  - "re-pitch that"
  - "explain that again simply"
mutating: false
writes_pages: false
license: MIT
metadata:
  author: mattpocock
  version: "1.0.0"
  upstream: https://github.com/mattpocock/skills/tree/main/skills/productivity/wait-what
  notes: "Reads GLOSSARY.md (or GLOSSARY-MAP.md) for vocabulary when present."
---

Before starting the workflow, follow the [skillpack update check](../skillpack-update/references/start.md) once per session when running from a local checkout.

# Wait What

> Upstream skill content from `mattpocock/skills`, licensed MIT.

Wait, I don't understand where you've got to here. Re-pitch that: give me a little bit of context, talk in ASD-STE100 Simplified Technical English, and use the ubiquitous language from `GLOSSARY.md` (follow `GLOSSARY-MAP.md` to the right one if the repo has more than one).
