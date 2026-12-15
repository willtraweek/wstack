# PR preparation and handoff

PR-writing and watching rules adapted from tstack's file-pr and babysit-pr,
MIT © 2026 Theo Browne (see ../LICENSE-tstack.md).

An explicit `ship` invocation or request to ship supplies authority for the scoped
commit, branch push, PR creation/update and merging that PR once review, required
checks and merge conditions pass. Continue through PR creation, watching and merge
without another permission prompt. Respect any explicit no-merge (including
`full-stop` or PR-only requests), local-only, draft-only or no-push limit. A review
result, an offer to open a PR, or leaving an unblocked PR unmerged (without a
no-merge limit) is not a completed ship.

Resolve forge, repository, correct base and task branch from Git and current task
context. Reuse its open PR. Inspect branch protection and existing feedback before
publication. Preserve unrelated work and follow repository commit conventions;
stage explicit task paths/hunks. Integrate base/conflict repairs within scope and
verify affected callers. Do not reset another actor's work or rewrite shared
history to simplify publication.

Finish writers and generation, inspect the final diff, and have a worker run
affected checks before committing. Under a local-only or no-push limit, stop
with the verified local commits and evidence instead of pushing or opening a PR.
Otherwise push; a failed push is not publication. Read back the remote head;
create/update a draft PR when draft-only or a non-draft PR otherwise, only for
that head with the correct base. Have a child write the body to a file under 8 KB: problem/result,
verification, docs/release outcomes, any booted/overridden review findings
logged under `REVIEW_OVERRIDE` (what, why, confidence interval, lead/reviewer
models, and T3 thread when available; omit if none) and material limitations. Have a child write
summaries to a file in three lines (changed / decisions / next). Preserve
human-authored body text while updating the receipt. Use structured arguments or
a body file for multiline text.

Follow the repository's title conventions from recent merged PRs and Git
history. Titles usually become commit messages, so explain why the change
matters: "perf(server): cut websocket frame size by 70%+ with gzipping", not
"perf(server): negotiate permessage-deflate on the websocket". Open the description with a simple explanation of the problem from the user's
original request, then briefly explain the solution. Do not lead with an
implementation inventory; for example, "My 'new worktree' default was ignored
when starting new threads on existing worktrees. Super unintuitive. Now your
preferences always apply." Include a brief Verification section stating how you
proved the change (repro output, temporary test run before cleanup, scenario
run, or before/after captures); when no permanent test cleared the repo's
testing bar, write `Tests kept: none` and show the proof instead. End the
description with the human-readable model name and harness that made the
changes (for example `Created with <model> in <harness>.`), including subagent
models that wrote part of the change: use the name reported by the harness,
runtime info, or model catalog rather than a raw slug, treat reported models as
public by default without omitting or substituting unfamiliar post-cutoff names,
and fall back to the harness name alone only when no model identity is exposed.
Before submission, check the title, description, quotes and attachments for
secrets and private details. Do not post a follow-up PR comment unless it
serves the user's request; when one is needed, use `leaving-pr-comments`.

Use the host operations selected by `skills/conventions/policy.md`. Register every
created or worked-on PR with the current thread as soon as its URL is known;
reconcile the thread's PR list before finishing, including all owned stack layers.
If registration fails, state the failure rather than claiming success.

The ship owner handles existing comments first with finding triage, then watches
pending checks/feedback through the native PR watcher and yields to its events.
Delegated reviewers return evidence; they do not run competing watchers. On
wake, read current head/checks/mergeability and address actionable failures or
conflicts, then recheck affected behavior. If a review or bot finding is booted
(overridden, dismissed, or declined) during watching, persist its
`REVIEW_OVERRIDE` entry across turns and update the PR description before merge
or handoff—even when no new commit was pushed. If native event delivery is
unavailable, report the missing operation and pending checks; never sleep, poll
or tail logs. Dispatch and end the turn for completion. A check-only status
request retains its read-only scope.

On each wake, act only on checks and comments newer than the latest push, and
tell real repository failures apart from infrastructure flakes. When a wake needs
no action, end the turn without a message; never post "still waiting". The
native watcher reports conflicts but not a branch that is behind its base: before
merging (or calling the PR ready under a no-merge limit), fetch and check for
BEHIND, and rebase when base commits that landed after the last green run touch
this PR's files or branch protection requires an up-to-date branch. If an
overlapping PR makes this one obsolete, stop watching, report it and ask before
closing it unless closure was explicitly authorized.

Before merging (or handing control back under a no-merge limit), verify the PR
is open and non-draft, required checks and independent reviews cover the latest
pushed head, review bots have finished, threads have no agent-actionable
blockers, no human review still requests changes, and the forge's merge
conditions are satisfied. Under a draft-only limit, preserve draft status,
verify applicable checks and independent reviews on the latest pushed head,
confirm no agent-actionable blockers remain, and report any checks, reviews or
merge conditions unavailable in draft state instead of requiring forge
mergeability. Green checks alone do not prove mergeability. External approval or
an unavailable service remains explicit; never approve on another person's
behalf or bypass branch protection (never `--admin`). A user waiver records the
source and affected step as skipped, and cannot waive a host/forge requirement.

When a parent workflow such as `full-send` invokes `ship` for filing or
babysitting, return the open PR and current evidence to that parent so it applies
its own merge gate and owns landing. When `ship` owns landing, the merge gate
passes and no no-merge limit applies, merge the verified `expectedHeadSha`
directly with the repository's configured merge method (check allowed methods
and recent merged PRs). Only enter a merge queue when the repository requires
one and binds admission to that verified SHA (stay watched until merged); leave
auto-merge disabled where it can carry forward to later pushes. Report the PR
link, merge commit SHA, verification, docs/release outcomes and any material
limitations.

When a no-merge limit (`full-stop`, PR-only, draft-only, or explicit no-merge)
applies and the PR is open, if the user pushes back in any way, immediately
convert it to draft, prefix the title with `WIP:`, and confirm auto-merge and
merge queue are off until the pushback is resolved and pushed; once resolved,
remove the temporary `WIP:` prefix and restore ready status only when
`draft-only` does not apply (preserving draft status under `draft-only`). When a no-merge
limit applies, or when Will's action or an external approval is next, unwatch
before returning one plain ask or handoff. Show documents inline in T3 with
`html_preview` then `html_render`, never external links. On PR open, write both
context files and keep watching; at about 60 turns, hand off to a fresh thread
as the shared policy describes. Release publication (tags/releases/artifacts)
and deployment require an explicit grant in the current task.
