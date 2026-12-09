---
name: show-me-your-work
version: 0.1.4
description: "Keep the agent’s own decision trail and handoff for substantial implementation or investigation. Owns project/run identity and separate trails when agents or worktrees act concurrently. Use for agent-work checkpoints and trail audits; plain transcript saving belongs to GBrain ingest."
triggers:
  - "/show-me-your-work"
  - "keep a decision trail"
  - "audit the decision trail"
  - "checkpoint this unattended task"
  - "project/run identity"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/show-me-your-work
  notes: "Adapted for wstack run folders, atomic checkpoints, scoped transcript access, and reuse of an eligible independent review."
---

# Show me your work

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Keep the agent's own trail for substantial work. Own correct project/run identity
and separate decision trails when worktrees or agents act concurrently; this is
not the generic wstack router's responsibility. Trivial tasks need no run or log.
For ordinary transcript saving with highlights, defer to GBrain's `ingest` owner
(`media-ingest` for media, `conversation-archive` for chat/session archives).
A request to preserve a transcript does not request an audit of the agent's work.
Load `skills/conventions/policy.md` and its selected host guidance once; remote
consumers use revision-bound delivered assets.

Resolve this `SKILL.md` through symlinks and walk to the root containing
`skillpack.json`. Resolve helpers and shared references from that real root,
never from a host's skill registration directory or a guessed install path.
Read [helper usage](references/helper-usage.md) when capturing or reusing evidence.

Mutable orchestrator state lives only in `.context/STATUS.md` and
`.context/DECISIONS.md` (Will's rules verbatim); grep DECISIONS before asserting a
rule. The parent indexes evidence and next action in STATUS. Helpers return
separate artifacts; append-only decision trails remain evidence, never a second
mutable task/PR/release store. Commit a trail only when reviewers need it.

Log meaningful choices, pivots, verified progress and real blockers. Skip the
self-evident. Use plain words: what happened, why, evidence that resolves, and
the actual result. The [template](references/decision-log-template.tsv) defines
the six columns. Timestamp evidence rows and sanitize cells; existing helper logs
remain reusable artifacts. Do not create run state merely to record a row.
Keep credentials out of rows and artifacts. A wrong row gets a correction that
names the row it supersedes; never edit or delete history.

Checkpoint the two context files after useful progress or a requested pause.
On PR open or about 60 turns, write both and stop; a `ship`, `full-send` or `full-stop`
run keeps watching and hands off as the shared policy describes. A successor starts from those
files plus the issue, verifies current Git/forge state and follows evidence
pointers; never select the newest run folder. Preserve existing trails and logs,
but do not start/update `run.json`, `state.ship` or `handoff.md` as resume state.
Use scratch only for rebuildable data, never as the only proof behind a claim.

Before handing back, [audit the trail](references/audit.md). Reuse an eligible
independent review that already covered this run's claims and evidence, such as
ship's adversarial review. When independent review is needed and none covers the
trail, request one through the host's supported delegation capability within the
task's scope. Do not manufacture a review or spawn one for every checkpoint.
Report unresolved flags with row/evidence pointers; distinguish self-audit from
independent review and state unavailable scoped transcript access honestly.

Other skills reference **show-me-your-work** by name and let it own this format.
