---
name: recall
version: 0.2.2
description: Recover the relevant decisions and resume point from scoped history, GBrain, and current workspace or PR evidence. Use when prior work is missing from context or a cold agent needs to pick it up; reuse an adequate handoff.
triggers:
  - "where did we leave off"
  - "recover the context for"
  - "pick up the prior session"
  - "recall my work on"
  - "reflect on this session"
  - "what went wrong this session"
mutating: true
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/recall
  notes: Owned scoped recovery with validated PR receipts and requested-pause references; uses the two-file context contract and evidence artifacts.
---

# Recall

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Recover enough context to make the next useful move. If the user supplied an
adequate pickup, use it and check only current facts that could change the next
action. Do not repeat the search because a new agent arrived. A progress update
within this chat belongs to `ketchup`; keeping a trail belongs to
`show-me-your-work`. A requested session retrospective ("what went wrong") is
answered here from the same evidence: observed failures first, then proposed
changes kept apart from rules the user actually adopted.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md` and the applicable transcript/PR capabilities
in `skills/conventions/hosts.md` (and its T3 binding there). Remote consumers need
revision-bound delivered assets; do not pretend inaccessible history was read.

Pin the topic, workspace and relevant time window from the request and known task
identity. Default to the active project and the named prior task; bound a general
"recent" search to the last seven days and state that choice. Honor an explicit
wider range. Read only related host threads or identified exports. Host-provided
IDs and scoped search locate history; newest timestamps never select a session
or run. Keep unrelated workspace and private source content out of the pickup.

For a specific continuation read [session pickup](references/session-pickup.md).
Start with its two `.context` files and issue, then the PR's `wstack-ship` receipt when
present, then recover only missing decision points. For topic recall across
sessions, search scoped host history and available GBrain knowledge for related
decisions, attempted fixes and reversions. Retrieve relevant full records and
follow consequential claims to their sources. Old summaries are leads, not proof
of current state or new human preferences. Report empty or unavailable sources
and retrieval lag. GBrain knowledge is not current host transcript access.

Validate what controls the next action against the actual branch, dirty changes,
code, PR head/base, check results and unresolved feedback. Bind reused evidence
to revisions, relevant working changes, scope and environment. Preserve evidence
whose conditions still hold; refresh affected claims instead of redoing all work.
Link an actual PR through the host when starting work on it. A receipt is an
evidence index, not authority to skip checks, push, merge or deploy.

Return the goal, relevant decisions with source pointers, current verified state,
inherited versus refreshed evidence, uncertainty and the next useful action.
A pickup or continuation request resumes execution already authorized by the
human records, even on a second machine without local state. Continue that work
through its existing owner without another launch confirmation. A recall-only
request such as "where did we leave off" returns the recovered state and stops.
Raise a genuinely new decision, conflicting limit or missing authority only when
it controls the next action. Missing tools are an execution limitation to report,
not a reason to ask permission again for authorized work.
Use [pause safely](references/pause-safely.md) only for a requested pause;
"keep going" never triggers it.
