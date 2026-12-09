---
name: no-comments
version: 0.1.2
description: Review comments and suppressions for stale claims or code that can express its intent more clearly. Use for a focused comment audit or an authorized comment cleanup, preserving unresolved safety constraints and useful public contracts.
triggers:
  - "audit these comments"
  - "clean up redundant comments"
  - "review comment suppressions"
  - "replace comment-only invariants"
  - "check these stale comments"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/no-comments
  notes: Owned evidence-first comment audit; retires comment-sicko, blanket deletion and ambiguity-as-permission. Ship runs it on its own diff before review, as upstream opening-a-pr did (Will, 2026-10-29).
---

# No comments

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Make intent easier to maintain. Resolve this SKILL.md through symlinks to the
root containing `skillpack.json`. Load `skills/conventions/policy.md` and its
selected host guidance once; remote consumers use the supplied revision-bound
conventions capsule. Report missing delivery rather than guessing an installed
path.

Use the caller's scope and requested mode. An audit or review returns findings;
apply fixes when cleanup or implementation is authorized. Without explicit files,
resolve the task's actual diff, including its selected working changes. `ship`
runs this in cleanup mode on its own diff before review; that is still an
evidence-first audit, never a blanket deletion pass.

1. Read each comment with the surrounding code, callers and relevant tests.
   Distinguish a redundant narration or obsolete fragment from a real invariant,
   external constraint, public API contract, legal notice or tool directive.
   A long comment is a signal to investigate, not proof of bad code.
2. Verify surprising claims against current behavior and available history. Use
   `how` for unclear mechanics or unresolved rationale only when useful.
   Classify the claim as supported, contradicted or unresolved. Preserve unresolved
   safety intent and explain what evidence is missing; ambiguity never authorizes
   deletion. A warning about our own code can still describe a real dependency.
3. Inspect suppressions by rule and purpose. Correctness or safety suppressions
   deserve a supported repair; style or tool limitations may justify a narrow
   suppression with rationale. Do not delete a directive until the underlying
   problem is fixed or the directive is proved unnecessary. Run the affected check.
4. For authorized cleanup, remove supported redundancies and fix stale facts.
   Prefer a clear name, type, module boundary or behavior test when it captures
   the actual constraint. If an accepted structural fix needs design exploration,
   ask `architect` for a scoped **sketch only**, reuse settled decisions, then
   implement only the accepted repair within the caller's authority. Keep useful
   comments when code cannot carry their rationale.
5. Verify the affected behavior and relevant compiler, lint or generated-doc checks.
   Remove a constraint comment only when equivalent enforcement or surviving
   documentation covers its intent, or current evidence disproves the constraint.
   If a needed repair is outside scope, preserve the warning and report the gap.

Return findings with locations, evidence, disposition and any applied repair.
Report preserved unresolved constraints and checks. Deletion count is not a
quality target. Do not introduce a persona, mandatory reviewer round or generic
approval gate for an already authorized fix.

Load `skills/conventions/principles/fix-root-causes.md` when assessing a workaround,
or `minimize-reader-load.md` when choosing a structural alternative.
