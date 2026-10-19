---
name: blast-radius
version: 0.1.1
description: Check what a change could break beyond its diff and test the facts its safety depends on. Use for a focused impact assessment, hidden consumers, or a small change whose safety needs proof.
triggers:
  - "blast radius"
  - "what could this break"
  - "check the hidden consumers"
  - "prove this change is safe"
  - "impact of this diff"
mutating: false
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/blast-radius
  notes: Owned focused safety assessment; executable evidence when feasible, narrow history anchor, and arena reserved for actual alternatives.
---

# Blast radius

Find breakage a symbol search alone misses, then check the facts the change's
safety depends on. Assess the existing change; do not apply repairs or publish it.
Use disposable local checks when helpful and preserve the caller's working changes.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md` and its selected host guidance once; remote
consumers use supplied revision-bound references or a scoped policy capsule.
Report missing delivery rather than guessing an installed path.

1. **Anchor the change.** Resolve base/head and task-owned dirty changes. Read the
   changed symbols, callers and tests, plus the introducing commit or linked PR
   when it explains a safety constraint. This narrow code/history anchor does not
   start a full `why` investigation. Use `why` only for an unresolved consequential
   rationale; return its evidence to this assessment.
2. **Follow hidden contracts.** Look beyond direct callers: persisted schemas,
   serialization and wire formats, configuration/flags, consumers in another
   package or language, teardown/timing, and the actual pinned dependency source
   and local patches. Do not invent a consumer or infer absence from one search.
3. **Name the safety facts.** State the smallest set of assumptions that clear the
   material risks. Trace a concrete failure path for each supported risk and cite
   where it crosses the boundary. Separate observed defects, plausible risks and
   checked/cleared risks; explain likelihood and consequence without fake precision.
4. **Test the decisive facts.** Prefer an existing check or a small disposable test
   calling the real implementation at the relevant version. Use meaningful inputs
   that would expose the suspected failure. Record the exact command, outcome,
   revision/working changes and environment. A real-app reproduction adds evidence
   when available and authorized. Never run destructive/live writes to prove safety.
   Static inspection or an unavailable runtime leaves the fact unproven; say so.

Return what changed, the decisive safety facts and their evidence level (static,
executed check, or real surface), supported risks, cleared risks and the cheapest
remaining check. Scope a passing check to its inputs; it is not universal proof.
Request independent review through `interrogate` when useful. Use `arena` only if
materially different alternatives need comparison, never merely because the diff
is wide. Neither call takes over the task or grants repair/merge authority.
