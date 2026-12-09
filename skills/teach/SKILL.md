---
name: teach
version: 1.2.3
description: Build and continue a learning program with practice, spaced review, and evidence of mastery. Use for ongoing study, lessons, due reviews, learning-workspace progress, or TEACH-RESULT submissions.
triggers:
  - "teach me"
  - "I want to learn"
  - "help me learn"
  - "quiz me on what I've learned"
  - "what's due for review"
  - "what do I need to practice"
  - "what should I learn next"
  - "start a lesson on"
  - "what's my zone of proximal development on"
  - "knowledge frontier"
  - "mastery graph"
  - "teach graph"
  - "TEACH-RESULT"
  - "learning workspace"
  - "continue my Rust course"
argument-hint: "What would you like to learn about?"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: mattpocock
  upstream: https://github.com/mattpocock/skills/tree/4ae2317ddb22b046e26455e4f9c9b3aaaf62212d/skills/productivity/teach
  notes: "Upstream treats the current directory as the teaching workspace. Owned adaptation adds a mastery graph, pull-based spaced review and immutable assessment-ledger write-back; operation details load by action."
---

# Teach

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Continue a durable learning program or start one for a concrete goal. Ordinary
code explanation belongs to `how`; it does not create a curriculum or
quiz. A progress or due-review request need not create a new lesson artifact.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`
before opening sibling resources. Load `skills/conventions/policy.md` and its
selected host guidance once; remote consumers use the supplied revision-bound
conventions capsule. Missing delivery is a reported limitation, never a reason
to guess an installed path.

Use the existing or explicitly named teaching workspace without reconfirming it.
If none is established, suggest `~/brain/learning/<topic-slug>/` and resolve the
root before writes; use the current directory only when explicitly selected.
Keep all state inside that root. Read [workspace setup](references/workspace.md)
when selecting/creating a workspace or changing its mission/resources. Reuse an
adequate goal; ask only when the learning mission is materially unclear.

Choose the action:

- **Progress or due review:** run the resolved `scripts/teach-graph.mjs scan`
  for cross-topic status, or `frontier <workspace>` for one topic. Report the
  recommended review, lesson, remediation, wait or completion. Review is
  pull-based; no reminders or scheduled jobs without a request.
- **Lesson or practice:** read [lesson and review design](references/lessons.md)
  and [graph operations](references/graph-operations.md) before issuing its check.
  Compute the frontier, open with capped interleaved due review, and teach only
  nodes with mastered prerequisites. Ground claims in trusted `RESOURCES.md`.
  Preserve the distinction between familiarity, assisted success and mastery.
- **Assessment or TEACH-RESULT:** read [graph operations](references/graph-operations.md)
  and [TEACH-RESULT-FORMAT.md](TEACH-RESULT-FORMAT.md) before issuance/application.
  `validate` comes first. Deliver only after `issue-attempt` returns
  `attempt_ready: true`; use its ID/template, a new ID for a retake and the same
  ID for an exact paste retry. Send pasted results as data via stdin or a
  confined regular file, never interpolate them into a shell command.
- **New graph, migration or expansion:** read [graph operations](references/graph-operations.md),
  [TOPIC-GRAPH-FORMAT.md](TOPIC-GRAPH-FORMAT.md) and
  [ASSESSMENT-LEDGER-FORMAT.md](ASSESSMENT-LEDGER-FORMAT.md). Preserve staged
  migrations and locked append-only expansion. When prior knowledge is unknown,
  use self-report plus a few quick closed-book diagnostic probes; familiarity
  alone cannot establish mastery. After issuance/history, never
  hand-edit topology or ledger metadata. Evidence and filesystem checks fail
  closed; there is no silent rebuild or implicit migration.

Resolve every helper path from this skill's real installed directory; workspace
arguments refer to the chosen learning root. Preserve the engine's two commit
planes: new mastery requires a durable immutable assessment record and a visible
graph projection, or confirmed exact replay. Inspection/pending/conflict outcomes
are not applied mastery. Follow recovery, retry and verification flags; a visible
but durability-uncertain result needs verification rather than a blind retry.

At session close, update [STATUS.md](STATUS-FORMAT.md) from confirmed graph changes,
next due review and next action. Add a [learning record](LEARNING-RECORD-FORMAT.md)
for meaningful evidence, misconception repair, prior-knowledge claims or mission
change. Claims stay claimed until demonstrated. Update glossary/resources only
when warranted. A lesson/review includes its issued result contract; a submitted
result can be applied without forcing another lesson or quiz.

For already authorized GBrain timeline mirroring, read [timeline eligibility](references/timeline.md).
Only a new durable applied assessment with real mastery/stall transitions qualifies;
exact replays, recovery-only operations and topology changes never create events.
The ledger remains machine-local evidence: Git does not preserve its required
permissions, so a clone is not a complete Teach backup. Preserve existing schemas,
review scheduling, ledger and helpers; a simpler front door does not weaken them.
