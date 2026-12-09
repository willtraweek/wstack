---
name: wait-what
version: 1.1.1
description: "Re-explain the previous answer in plain language with the missing context. Use when the user says they are confused, lost the thread, or wants the explanation pitched again."
triggers:
  - "wait what"
  - "I don't follow"
  - "re-pitch that"
  - "explain that again simply"
  - "I lost you"
  - "I'm confused"
  - "lost the thread"
  - "say that without jargon"
  - "restate your last message"
mutating: false
writes_pages: false
license: MIT
metadata:
  author: "Will Traweek; adapted from Matt Pocock and Lauren Tan"
  version: "1.0.0"
  upstream: "https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/bro"
  notes: "Owned explanation repair merging PStack bro into the single wait-what capability. Matt Pocock source stays independently pinned in skills/_vendored.json."
---

# Wait What

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Adapted from Matt Pocock's wait-what and Lauren Tan's PStack bro.

Resolve this file through symlinks to the skillpack root before opening siblings.
Load `skills/conventions/policy.md` and relevant host guidance once; remote
consumers use the supplied revision-bound conventions capsule.

Repair your previous explanation. Lead with the point, add the missing context,
and replace jargon with familiar words. Use one concrete example if it helps;
do not repeat the same dense answer with synonyms. Define a necessary domain term
using the relevant `GLOSSARY.md` when available.

Correct a wrong claim openly instead of simplifying it into another wrong claim.
Answer here and return to the existing task. A requested playback of the user's
goal is answered the same way; `how` explains code or changes. This helper owns confusion
about the last answer and does not start a course, interview or approval round.
