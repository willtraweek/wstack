# Plan 005 (spike): Design the gbrain integration for teach — due-review push and learning-event write-back

> **Executor instructions**: This is a DESIGN SPIKE, not a build plan. The
> deliverable is a written design doc plus a go/no-go recommendation — no
> production code changes. Follow the steps, honor STOP conditions, and when
> done update this plan's status row in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 77ecd736..HEAD -- skills/teach/ docs/guides/push-context.md`
> Changes from plans 001–004 are expected. If SKILL.md gained a gbrain-ops
> section (beyond the existing "GBrain Workspace Convention"), someone
> started this integration already — STOP and report.

## Status

- **Priority**: P3
- **Effort**: M (investigation + design doc; implementation estimated separately by the spike)
- **Risk**: LOW (no code changes)
- **Depends on**: none (informed by 001–004 but not blocked)
- **Category**: direction
- **Planned at**: commit `77ecd736`, 2026-07-07

## Why this matters

The teach skill's frontmatter sells itself as a gbrain adaptation ("adds a
mastery graph, review scheduler, and result write-back loop"), but its gbrain
integration today is purely a file-placement convention: put the workspace
under `~/brain/learning/<topic-slug>/` so Markdown syncs, add frontmatter.
Grounded gaps, from the skill's own text:

1. **Review is pull-only.** The skill ships triggers like "what's due for
   review" — but nothing surfaces due reviews unless the user thinks to ask.
   Spaced repetition that waits to be asked loses to forgetting. The repo has
   two native push surfaces this could ride: `volunteer_context` (push-based
   context, v0.42.43.0, `docs/guides/push-context.md`) and the cron/jobs
   system (`cron-scheduler` skill).
2. **Learning events never reach the brain.** A `TEACH-RESULT` updates
   `TOPIC-GRAPH.md`, but nothing lands in gbrain's timeline/chronicle — so
   "what did I learn this month?" and cross-source connections (a meeting
   note touching a topic the user is studying) can't see mastery events.
   SKILL.md frontmatter declares `writes_pages: false` and no gbrain op is
   ever invoked.

The trade-off this spike must respect: the skill derives from an MIT upstream
(`mattpocock/skills`) and should keep working with zero gbrain daemon —
integration must be additive and optional, not load-bearing.

## Current state

- `skills/teach/SKILL.md` — "## GBrain Workspace Convention" (lines 205–218
  at `77ecd736`) is the entire integration: workspace path suggestion +
  frontmatter (`type: concept`).
- `skills/teach/scripts/teach-graph.mjs` — `result` command already computes
  everything a timeline event needs (`{ pass, updated_node, frontier }` JSON
  on stdout).
- Push surfaces that exist in the repo (verify current shape during the spike):
  - `volunteer_context` op (contract in `src/core/operations.ts`; guide at
    `docs/guides/push-context.md`).
  - `mcp__gbrain__add_timeline_entry`, `chronicle_*` ops (timeline/chronicle).
  - `skills/cron-scheduler/` + `gbrain jobs submit shell` (scheduled checks).
  - The advisor collector pattern (`src/core/advisor/` — 8 collectors compute
    ranked, read-only suggested actions).

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Read op contracts | `grep -n "volunteer_context\|add_timeline_entry" src/core/operations.ts` | line hits to read |
| Advisor collector shape | `ls src/core/advisor/` | collector files to skim |
| Confirm frontier JSON | `bun skills/teach/scripts/teach-graph.mjs frontier <fixture-ws> --today <date>` | `due_reviews` array in JSON |

## Scope

**In scope**:
- Reading code/docs; writing `plans/005-spike-report.md` (the deliverable).
- Throwaway experiments in a scratch directory outside the repo.

**Out of scope** (hard):
- ANY change to `skills/teach/*`, `src/*`, or other repo files.
- Publishing, scheduling actual crons, or writing to the user's real brain.

## Steps

### Step 1: Map the two integration seams

Read `docs/guides/push-context.md`, the `volunteer_context` +
`add_timeline_entry` contracts in `src/core/operations.ts`, one advisor
collector in `src/core/advisor/`, and `skills/cron-scheduler/SKILL.md`.
For each candidate seam, record in the report: what triggers it, what it can
read (can it cheaply run `teach-graph.mjs frontier` or read TOPIC-GRAPH.md
files under `~/brain/learning/*/`?), and its failure mode when the teach
workspace doesn't exist.

### Step 2: Design option A — due-review push

Specify the smallest version of: "when ≥N reviews are due in any learning
workspace, the user hears about it without asking." Compare (a) a
`volunteer_context`/reflex surface, (b) a cron template documented in
SKILL.md that runs `teach-graph.mjs frontier` over `~/brain/learning/*/` and
notifies, (c) an advisor collector ("due reviews" as a ranked suggested
action). Pick one primary recommendation; estimate effort (S/M/L) and name
the files it would touch.

### Step 3: Design option B — learning-event write-back

Specify how a `TEACH-RESULT` application also lands a timeline/chronicle
entry (e.g. "mastered <node> in <topic>") — likely a SKILL.md instruction to
call `add_timeline_entry` after `result`, NOT a script-level dependency on a
running daemon. Decide: which events qualify (mastery transitions and stalls,
not every practice rep), what `writes_pages` should be, and how this stays a
no-op for non-gbrain users of the upstream skill.

### Step 4: Write the report and recommendation

Write `plans/005-spike-report.md`: the seam map, both designs, effort
estimates, a single recommended sequencing (or an explicit "not worth it —
here's why"), and the open questions only the maintainer can answer (e.g.
notification channel, whether teach workspaces are reliably brain-synced in
practice).

## Test plan

None — no production code. The report must include a "how we'd verify"
section for each design (e.g. a fixture workspace with a past-due node
produces one volunteered context item and no duplicates on re-run).

## Done criteria

- [ ] `plans/005-spike-report.md` exists with: seam map, options A and B, one
      recommendation with S/M/L estimate, open questions
- [ ] `git status` shows no modified files — only the new report (and this
      plan's status row in `plans/README.md`)

## STOP conditions

- Any step seems to require editing repo source — this spike must not.
- `volunteer_context` or the advisor framework has changed shape so much that
  `docs/guides/push-context.md` contradicts `src/core/operations.ts` — report
  the contradiction as a findings bonus instead of guessing.

## Maintenance notes

- If the maintainer green-lights a design, turn the report into a normal
  build plan (`plans/006-*`) with the full template before implementation.
- Keep the upstream-portability constraint in every design: the teach skill
  must keep working with no gbrain daemon present.
