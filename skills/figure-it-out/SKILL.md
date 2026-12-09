---
name: figure-it-out
version: 0.1.4
description: Diagnose and fix bugs with reproduced causes and regression evidence, or carry a substantial implementation through a concrete completion check. Use for debugging, flaky tests, root-cause repairs, or a multi-part task to figure out and finish.
triggers:
  - "figure it out"
  - "investigate this bug"
  - "investigate this error"
  - "debug why"
  - "debug this"
  - "fix this bug"
  - "why is this broken"
  - "root-cause this and fix it"
  - "root cause analysis"
  - "this test is flaky"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/figure-it-out
  notes: Owned execution and debugging workflow with conditional playbooks, evidence-based continuation and native delegation. No automatic PR or landing.
---

# Figure it out

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Own one authorized run through a checkable result. Inside another workflow,
return the scoped repair and evidence to its owner. Do not restart the global
router, open a competing PR, or turn checkpoints into permission gates.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md` and its selected host guidance once; remote
consumers use supplied revision-bound references or a scoped policy capsule.
Report missing delivery rather than guessing an installed path.

State the expected behavior, scope, relevant revision and working changes, and
what observation will establish completion. Reuse a sufficient brief and known
decisions. Give a short informational checkpoint before sustained work; continue
authorized work unless an unresolved decision or missing authority matters.

Load only the procedure that helps:

- Bug, regression, error or flaky test: [bug fix](references/bug-fix.md).
  Reproduce first, test explicit hypotheses, confirm the mechanism, repair within
  scope, and show a regression check failing before and passing after the fix.
- Substantial feature or migration: [feature](references/feature.md).
  Use `architect` only for a real unresolved design choice.
- Sustained work needing a tailored sequence: [autonomous run](references/autonomous-run.md).
- Useful delegated work: [orchestrate](references/orchestrate.md); read
  `skills/conventions/delegation.md` and `models.md` for the scoped brief and
  available model roles. Work directly when delegation adds no distinct value.
- Several independent outputs under one brief: optional
  [coordinated work](references/autopilot-full.md), with one writer per output.

Another pass needs a concrete next hypothesis, new evidence or useful uncovered
scope. Repeated failure is evidence to test the shared premise, not to repeat the
same change. Useful repair stays within the common two-full-gate budget; there is no generic
“may I continue?” gate.
When useful approaches are exhausted, report the exact incomplete state,
attempts, missing evidence/access/decision and best next action. Never weaken the
completion check to claim success.

For long runs, use `show-me-your-work` at meaningful decisions and checkpoints;
short repairs need no separate trail. Keep mutable recovery state only in the
two `.context` files; trails and handoffs are evidence snapshots. Validate
delegated artifacts yourself. Finish with the result or confirmed cause, scoped
changes, actual verification (including before/after evidence), remaining gaps
and the trail path when one exists. `ship` owns PR preparation when requested;
this skill does not imply publication, merge or deployment authority.
Diagnosis-only requests keep their read-only scope.