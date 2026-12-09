---
name: ketchup
version: 0.2.0
description: "Catch you up on a chat, a project or an epic: GitHub issues, PRs and checks first, then the threads and agents that touched them, with only decisions or steps that actually need you. Use for 'where do we sit', epic status or a progress update; preparing a PR belongs to ship."
triggers:
  - "/ketchup"
  - "catch me up on this chat"
  - "what changed while I was away"
  - "what is waiting on me"
  - "give me a progress update"
  - "where do we sit on"
  - "where do we stand"
  - "how are we doing on the epics"
  - "status of the epics"
  - "what happened here"
mutating: false
writes_pages: false
license: MIT
metadata:
  author: Lauren Tan; adapted by Will Traweek
  upstream: https://github.com/cursor/plugins/tree/75fabace38ce507ee044546eaca64167c8c1e21b/pstack/skills/ketchup
  notes: Owned read-only progress summary with live state checks and human-only action items. Widened in Nov 2026 to project and epic scope after ten status threads were opened fresh in three weeks.
---

# Ketchup

<!-- wstack:update-check:begin -->
> Once per interactive session—unless a `SessionStart` hook already reported `wstack-update:` (skip in delegated/subagent or remote MCP-only runs)—resolve this `SKILL.md` through symlinks to `<skillpack-root>` (containing `skillpack.json`) and run `python3 "<skillpack-root>/scripts/wstack-setup.py" update session`; on `UPDATE_AVAILABLE` follow `<skillpack-root>/skills/skillpack-update/references/start.md`, and on `UPDATED` re-read this `SKILL.md` before continuing.
<!-- wstack:update-check:end -->

Catch the user up on one scope. The default scope is this chat since their last
substantive message before the status request. A named project, epic, issue list
or another thread ("where do we sit on the epics", "what happened in that thread")
is the wider scope; take the widest one the question names. Agent results and
notifications are not human messages. Include older unresolved user decisions
when still relevant. Missing prior working context belongs to `recall`; preparing
or updating a PR belongs to `ship`.

For a project or epic scope, GitHub is the source of record and is read first:
the epic and child issues, their PRs, check results, merge state and the latest
comments. Then find the threads that touched those issues (in T3 Code,
`t3_thread_search` and `t3_thread_read`; otherwise the host's transcript access)
and their recorded state in `.context/STATUS.md`, `.context/DECISIONS.md` and
workers' `RESULT.md`. A thread's claim that an issue is done counts only when
GitHub shows it. Lay the result out as a checklist per issue: done, open with a
PR, in progress in a named thread, blocked, or not started. When more than a
handful of items have dependencies, show the tree inline as a diagram as well.

Resolve this SKILL.md through symlinks to the root containing `skillpack.json`.
Load `skills/conventions/policy.md` and applicable PR/task/transcript capabilities
in `skills/conventions/hosts.md`; remote consumers need revision-bound delivered
assets. Reuse the current chat and its evidence, keeping unrelated work private.

Automatically read the available current state of PRs/checks and delegated tasks
the scope touched. Inspect reported results against the latest head and actual
task status; do not present a stale agent claim as completed work. Check numbers
against their source, and correct earlier claims plainly. If access is unavailable,
label the exact state unknown and explain the limit. Do not poll, start a watcher,
spawn more work, change code, publish or post anything during this read-only update.
The task owner handles host PR registration/watch lifecycle when execution resumes.

Lead with what needs the user, or say nothing does. Explain what changed and
whether each requested outcome is done, running, failed, blocked or unverified.
Use plain language and names the user recognizes. Include hashes, commands or
counts only when they help assess a result or act. Keep useful source/PR links.
Reuse existing screenshots or artifacts when they explain the change; never
invent a capture or a result. No visual is needed for a simple status list.

An action item must require human judgment, missing authority/access, or an
explicitly reserved step such as merge. Work the agent can finish is agent work,
not an approval request. For each actual call, give the item/link, decision,
recommendation, necessary evidence, tradeoffs and material risk so the reply is
enough to decide. Do not manufacture options, risks or a generic "go" gate.
Name unknown facts that affect a decision. Never call a PR merge-ready when
required checks, feedback or mergeability remain unresolved.

End with agent-owned work still pending and its next useful action. A status
request during authorized execution does not cancel that execution; return to
the owner to continue unless the user requested a stop. Keep the report as short
as the actual changes and decisions allow, without dropping a waiting item.
