# PR preparation and handoff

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

Before handing control back, verify the PR is open and non-draft, required checks
and reviews cover the latest pushed head, threads have no agent-actionable blockers,
and the forge's merge conditions are satisfied. Green checks alone do not prove
mergeability. External approval or an unavailable service remains explicit; never
approve on another person's behalf. A user waiver records the source and affected
step as skipped, and cannot waive a host/forge requirement. Unwatch before returning
one plain ask when Will's step is next. Show documents inline in T3 with
`html_preview` then `html_render`, never external links. On PR open or about
60 turns, write both context files and stop; the successor starts there plus the
issue. Merge, auto-merge, release publication and deployment require an explicit
grant in the current task.
