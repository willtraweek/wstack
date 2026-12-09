---
name: how
version: 0.1.2
description: Trace code and runtime flow into a cited explanation of how a subsystem works, where behavior lives, which boundaries it crosses, and why it was built that way. Use for code walkthroughs, ownership or rationale questions, or diagnosis without a requested repair.
triggers:
  - "how does this code"
  - "how does this subsystem"
  - "where is this handled in code"
  - "where are these enforced in code"
  - "which package owns"
  - "walk me through the runtime"
  - "why did we choose this code"
  - "why does this code"
  - "explain this change to me"
mutating: false
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/how
  notes: Owned code exploration and explanation; substantial scope separates exploration from synthesis. Owns shared investigation and forensic references.
---

# How

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Give the reader a working mental model grounded in the relevant code and runtime.
Explain the requested scope; keep product code and external state unchanged.
Find-and-fix work belongs to `figure-it-out`. Rationale questions ("why does
this code do that") and bounded walkthroughs of a change belong here too: cite
history, GBrain or workspace evidence, label inference and name coverage gaps.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md` and its selected host guidance once; remote
consumers use supplied revision-bound references or a scoped policy capsule.
Report missing delivery rather than guessing an installed path.

For a narrow question, inspect the entrypoint, calls and tests directly and answer.
A small answer needs no fresh fan-out or separate explainer. State a reasonable
interpretation when context is ambiguous, then explore.

For a substantial subsystem, separate evidence gathering from explanation:

1. Identify distinct exploration angles (for example entrypoints, state ownership,
   and integration boundaries) and the revision/working changes being examined.
2. Gather findings using [explorer brief](references/explorer-prompt.md).
   Parallel read-only explorers help when the angles are independent; use
   `skills/conventions/delegation.md` and `models.md` (`researcher` role).
   Otherwise explore directly, then synthesize in a separate pass. Report any
   requested independent coverage that the host cannot supply.
3. Build the explanation with [explainer brief](references/explainer-prompt.md).
   The parent or a useful separate explainer reconciles findings and checks
   contradictions against code. A child summary alone is not evidence.

For a code investigation, read [investigation](references/investigation.md).
For a live process, read [runtime forensics](references/runtime-forensics.md);
for an existing capture, read [trace forensics](references/trace-forensics.md).
Load only the relevant one.

Lead with the answer, then the trigger, data/state transitions, important boundaries
and locations needed to follow it. Cite actual files/symbols and runtime artifacts;
separate observed behavior from a static reading or a hypothesis. Explain non-obvious
constraints and coverage gaps. Use a diagram only when it clarifies the flow.
Do not infer author intent from behavior or start a learning curriculum.
