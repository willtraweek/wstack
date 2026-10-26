# PR preparation and handoff

PR-writing and watching rules adapted from tstack's file-pr and babysit-pr,
MIT © 2026 Theo Browne (see ../LICENSE-tstack.md).

An explicit ship invocation or request to ship or prepare a PR supplies authority
for the scoped commit, branch push and PR creation/update. After review and required
checks pass, continue to the actual PR without another permission prompt. Respect
any explicit local-only, draft-only or no-push limit. A review result or an offer
to open a PR is not a completed ship handoff.

Resolve forge, repository, correct base and task branch from Git and current task
context. Reuse its open PR. Inspect branch protection and existing feedback before
publication. Preserve unrelated work and follow repository commit conventions;
stage explicit task paths/hunks. Integrate base/conflict repairs within scope and
verify affected callers. Do not reset another actor's work or rewrite shared
history to simplify publication.

Finish writers and generation, inspect the final diff, and have a worker run
affected checks before committing and pushing. A failed push is not publication. Read back the
remote head; create/update a non-draft PR only for that head with the correct
base. Have a child write the body to a file under 8 KB: problem/result,
verification, docs/release outcomes and material limitations. Have a child write
summaries to a file in three lines (changed / decisions / next). Preserve
human-authored body text while updating the receipt. Use structured arguments or
a body file for multiline text.

Follow the repository's title conventions from recent merged PRs and Git
history. Titles usually become commit messages, so explain why the change
matters: "perf(server): cut websocket frame size by 70%+ with gzipping", not
"perf(server): negotiate permessage-deflate on the websocket". Open the
description with a simple explanation of the problem from the user's original
request, then briefly explain the solution. Do not lead with an implementation
inventory; for example, "My 'new worktree' default was ignored when starting new
threads on existing worktrees. Super unintuitive. Now your preferences always
apply." Before submission, check the title, description, quotes and attachments
for secrets and private details. Do not post a follow-up PR comment unless it
serves the user's request; when one is needed, use `leaving-pr-comments`.

Use the host operations selected by `skills/conventions/policy.md`. Register every
created or worked-on PR with the current thread as soon as its URL is known;
reconcile the thread's PR list before finishing, including all owned stack layers.
If registration fails, state the failure rather than claiming success.

The ship owner handles existing comments first with finding triage, then watches
pending checks/feedback through the native PR watcher and yields to its events.
Delegated reviewers return evidence; they do not run competing watchers. On
wake, read current head/checks/mergeability and address actionable failures or
conflicts, then recheck affected behavior. If native event delivery is
unavailable, report the missing operation and pending checks; never sleep, poll
or tail logs. Dispatch and end the turn for completion. A check-only status
request retains its read-only scope.

On each wake, act only on checks and comments newer than the latest push, and
tell real repository failures apart from infrastructure flakes. When a wake needs
no action, end the turn without a message; never post "still waiting". The
native watcher reports conflicts but not a branch that is behind its base: before
calling the PR ready, or merging under `full-send`, fetch and check for BEHIND,
and rebase when base commits that landed after the last green run touch this PR's
files. If an overlapping PR makes this one obsolete, stop watching, report it and
ask before closing it unless closure was explicitly authorized.

Before handing control back, verify the PR is open and non-draft, required checks
and reviews cover the latest pushed head, threads have no agent-actionable blockers,
and the forge's merge conditions are satisfied. Green checks alone do not prove
mergeability. External approval or an unavailable service remains explicit; never
approve on another person's behalf. A user waiver records the source and affected
step as skipped, and cannot waive a host/forge requirement. Unwatch before returning
one plain ask when Will's step is next. Show documents inline in T3 with
`html_preview` then `html_render`, never external links. On PR open or about
60 turns, write both context files and stop; the successor starts there plus the
issue. When `full-send` or `full-stop` is running, write them at PR open and keep
watching instead; at about 60 turns, hand off to a fresh thread as the shared policy describes. Merge, auto-merge, release publication and deployment require an explicit
grant in the current task.
