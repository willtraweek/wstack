---
name: swarm
version: 0.1.3
description: Coordinate useful parallel workers with exact revisions, isolated outputs and a consolidated coverage report. Use for partitioned investigation, independent verification slices or explicitly requested worker races.
triggers:
  - "swarm this"
  - "split this into parallel workers"
  - "parallel coverage of these areas"
  - "race workers on this task"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/swarm
  notes: Owned native delegation with one writer per output, exact evidence identity and honest missing coverage.
---

# Swarm

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

The parent owns completion; workers return scoped evidence or artifacts. Use
parallel work only when useful independent slices or a justified race exist.
Small direct work needs no swarm. Candidate synthesis belongs to `architect`.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md` and selected host guidance once; remote
consumers use the supplied revision-bound conventions capsule. Report missing
delivery. Use `skills/conventions/delegation.md` and `skills/conventions/models.md`
for every child: `implementer`, `researcher` or `reviewer` according to its job,
resolved from the live catalog with the shared latest `gpt-sol` default in
`skills/conventions/models.toml`.

1. State the done predicate, required slices and the parent-owned final output.
   For a race, declare first verified success, rank all, or best-of before launch.
   Record the exact base/head and relevant working changes; measurement briefs
   also specify workloads, sample unit, order and method.
2. Assign one writer per file/output. Use host-native child tasks and separate
   worktrees for code writers. Commit the intended input first and branch from its
   verified SHA; never transfer patch files. Never assume isolation copied the
   parent's dirty state. Read
   [isolation](references/isolation.md) for overlapping resources and staged work.
3. Give each worker a self-contained brief with known answers, authority, owned
   outputs, exact input revisions, checks and return boundary. Workers report
   PASS, ISSUES or BLOCKED, with actual revisions, model used, evidence and gaps.
   PASS applies only to that slice. Retain task IDs and consume native completion
   events; no second queue, scheduler or autonomous PR owner is introduced.
4. Validate terminal results and artifacts. Reject stale/mismatched evidence and
   target a useful retry with corrected inputs; do not retry unchanged failures
   indefinitely. Mark absent slices and dropouts as missing coverage. For first
   success, verify the result before stopping other workers through host operations.
5. Integrate authorized output under one parent writer, resolve conflicts, and run
   checks for the combined final state. Separate worker passes do not prove an
   integration. Preserve active worktrees, uncommitted work and evidence; cleanup
   is limited to owned scratch resources whose tasks have ended.

Return one report with each required slice, revision, outcome, evidence, supported
issues and missing coverage. Include the predeclared race rule when relevant.
The caller keeps final task, PR and release ownership.

Remote publication uses the dependency declaration in
`references/gbrain-files.json`; it does not publish or grant external authority.
