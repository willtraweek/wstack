---
name: wait-what
version: 1.0.1
description: "Re-explain the previous answer in plain language with the missing context. Use when the user says they are confused, lost the thread, or wants the explanation pitched again."
triggers:
  - "wait what"
  - "I don't follow"
  - "re-pitch that"
  - "explain that again simply"
  - "I lost you"
  - "I'm confused"
  - "lost the thread"
mutating: false
writes_pages: false
license: MIT
metadata:
  author: mattpocock
  version: "1.0.0"
  upstream: https://github.com/mattpocock/skills/tree/main/skills/productivity/wait-what
  notes: "Implicitly eligible on clear confusion cues; reads available glossary vocabulary. bro merges here in a later wave."
---

Before starting the workflow, follow the [skillpack update check](../skillpack-update/references/start.md) once per session when running from a local checkout.

# Wait What

> Upstream skill content from `mattpocock/skills`, licensed MIT.

Wait, I don't understand where you've got to here. Re-pitch that: give me a little bit of context, talk in ASD-STE100 Simplified Technical English, and use the ubiquitous language from `GLOSSARY.md` (follow `GLOSSARY-MAP.md` to the right one if the repo has more than one).
