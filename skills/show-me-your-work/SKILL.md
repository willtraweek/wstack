---
name: show-me-your-work
version: 0.1.2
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
Read [helper usage](references/helper-usage.md) when starting or resuming a run.

The parent owns the canonical `decisions.tsv` in the run folder under
`$WSTACK_HOME` (default `~/.wstack`). Helpers return separate evidence artifacts;
the parent checks their claims and appends the useful results. Commit a trail to
the project only when a reviewer needs it to trust the result.

Log meaningful choices, pivots, verified progress and real blockers. Skip the
self-evident. Use plain words: what happened, why, evidence that resolves, and
the actual result. The [template](references/decision-log-template.tsv) defines
the six columns; the helper supplies timestamps, locking and cell sanitation.
Keep credentials out of rows and artifacts. A wrong row gets a correction that
names the row it supersedes; never edit or delete history.

Checkpoint `run.json` and `handoff.md` after useful progress or a requested pause.
The snapshot names the task, known decisions, present state, next useful action,
relevant evidence and blockers. Preserve completed runs. Use `cache/` and `tmp/`
only for rebuildable scratch, never as the only evidence behind a claim.

For a pickup, read the handoff and recent rows first, then verify current Git and
task state before reusing evidence. The same conversation can reuse its verified
run; another conversation or replacement agent starts a linked successor. Never
select the newest folder as a substitute for knowing which task it belongs to.

Before handing back, [audit the trail](references/audit.md). Reuse an eligible
independent review that already covered this run's claims and evidence, such as
ship's adversarial review. When independent review is needed and none covers the
trail, request one through the host's supported delegation capability within the
task's scope. Do not manufacture a review or spawn one for every checkpoint.
Report unresolved flags with row/evidence pointers; distinguish self-audit from
independent review and state unavailable scoped transcript access honestly.

Other skills reference **show-me-your-work** by name and let it own this format.
